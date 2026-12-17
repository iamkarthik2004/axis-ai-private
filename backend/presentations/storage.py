"""Workspace storage for AXIS AI Presentations (JSON file store or optional MongoDB)."""
from __future__ import annotations

import json
import os
import re
import time
import uuid
from pathlib import Path
from typing import Any

from fastapi import HTTPException

BACKEND_ROOT = Path(__file__).resolve().parent.parent
PRESENTATIONS_DIR = BACKEND_ROOT / 'data' / 'presentations'
PRESENTATIONS_DIR.mkdir(parents=True, exist_ok=True)

_mongo_collection = None
if os.getenv('MONGO_URI'):
    try:
        from pymongo import MongoClient

        _mongo_collection = MongoClient(
            os.environ['MONGO_URI'],
            serverSelectionTimeoutMS=3000,
        ).axis.presentations
    except Exception:
        _mongo_collection = None

ID_PATTERN = re.compile(r'^[a-f0-9]{32}$')


def _validate_id(pres_id: str) -> str:
    if not ID_PATTERN.fullmatch(pres_id or ''):
        raise HTTPException(404, 'Presentation not found')
    return pres_id


def _summary_item(pres: dict[str, Any]) -> dict[str, Any]:
    slides = pres.get('slides') or []
    return {
        'id': pres['id'],
        'title': pres.get('title', 'Untitled Presentation'),
        'description': pres.get('description', ''),
        'aspectRatio': pres.get('aspectRatio', '16:9'),
        'dimensions': pres.get('dimensions', {'width': 960, 'height': 540}),
        'theme': pres.get('theme', {}),
        'slideCount': len(slides),
        'coverSlide': slides[0] if slides else None,
        'createdAt': pres.get('createdAt', 0),
        'updatedAt': pres.get('updatedAt', 0),
        'presentationType': (pres.get('config') or {}).get('presentationType', 'Business'),
    }


def list_presentations(limit: int = 50) -> list[dict[str, Any]]:
    if _mongo_collection is not None:
        docs = list(_mongo_collection.find({}, {'_id': 0}).sort('updatedAt', -1).limit(limit))
        return [_summary_item(d) for d in docs]

    items: list[dict[str, Any]] = []
    for path in PRESENTATIONS_DIR.glob('*.json'):
        try:
            data = json.loads(path.read_text(encoding='utf-8'))
            items.append(data)
        except Exception:
            continue
    items.sort(key=lambda x: float(x.get('updatedAt') or 0), reverse=True)
    return [_summary_item(d) for d in items[:limit]]


def get_presentation(pres_id: str) -> dict[str, Any]:
    _validate_id(pres_id)
    if _mongo_collection is not None:
        doc = _mongo_collection.find_one({'id': pres_id}, {'_id': 0})
    else:
        path = PRESENTATIONS_DIR / f'{pres_id}.json'
        doc = json.loads(path.read_text(encoding='utf-8')) if path.exists() else None
    if not doc:
        raise HTTPException(404, 'Presentation not found')
    return doc


def save_presentation(pres: dict[str, Any]) -> dict[str, Any]:
    now = time.time()
    pres = dict(pres)
    if not pres.get('id') or not ID_PATTERN.fullmatch(str(pres['id'])):
        pres['id'] = uuid.uuid4().hex
    if not pres.get('createdAt'):
        pres['createdAt'] = now
    pres['updatedAt'] = now

    if _mongo_collection is not None:
        _mongo_collection.replace_one({'id': pres['id']}, pres, upsert=True)
    else:
        target = PRESENTATIONS_DIR / f"{pres['id']}.json"
        tmp = PRESENTATIONS_DIR / f"{pres['id']}.json.tmp"
        tmp.write_text(json.dumps(pres, ensure_ascii=False), encoding='utf-8')
        tmp.replace(target)
    return pres


def rename_presentation(pres_id: str, new_title: str) -> dict[str, Any]:
    doc = get_presentation(pres_id)
    cleaned = new_title.strip()[:180]
    if not cleaned:
        raise HTTPException(400, 'Presentation title cannot be empty.')
    doc['title'] = cleaned
    return save_presentation(doc)


def duplicate_presentation(pres_id: str) -> dict[str, Any]:
    doc = get_presentation(pres_id)
    copy_doc = json.loads(json.dumps(doc))
    now = time.time()
    copy_doc['id'] = uuid.uuid4().hex
    copy_doc['title'] = f"{doc.get('title', 'Untitled')} (Copy)"[:180]
    copy_doc['createdAt'] = now
    copy_doc['updatedAt'] = now
    return save_presentation(copy_doc)


def delete_presentation(pres_id: str) -> dict[str, bool]:
    _validate_id(pres_id)
    if _mongo_collection is not None:
        res = _mongo_collection.delete_one({'id': pres_id})
        if res.deleted_count == 0:
            raise HTTPException(404, 'Presentation not found')
        return {'deleted': True}
    path = PRESENTATIONS_DIR / f'{pres_id}.json'
    if not path.exists():
        raise HTTPException(404, 'Presentation not found')
    path.unlink()
    return {'deleted': True}
