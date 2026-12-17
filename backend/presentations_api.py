"""FastAPI router for AXIS AI Presentation Studio."""
from __future__ import annotations

import io
import json
import logging
import re
import time
import uuid
from pathlib import Path
from typing import Any

import pandas as pd
from docx import Document
from fastapi import APIRouter, File, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse, StreamingResponse
from pptx import Presentation as PptxPresentation
from pypdf import PdfReader
from starlette.concurrency import run_in_threadpool

from presentations.exporter import export_presentation_to_pptx
from presentations.gemini_service import presentation_ai_service
from presentations.layout_engine import (
    build_blank_presentation,
    build_slide_from_content,
    validate_and_sanitize_presentation,
)
from presentations.schemas import (
    AIEditRequest,
    BulkDeleteRequest,
    CreateBlankRequest,
    Dimensions,
    GeneratePresentationRequest,
    PresentationModel,
    RenamePresentationRequest,
    SpeakerNotesRequest,
    ThemeConfig,
)
from presentations.storage import (
    delete_presentation,
    duplicate_presentation,
    get_presentation,
    list_presentations,
    rename_presentation,
    save_presentation,
)
from presentations.themes import LAYOUT_CATALOG, THEMES, get_dimensions, get_theme

router = APIRouter(prefix='/api/presentations', tags=['presentations'])
logger = logging.getLogger(__name__)

MAX_FILE_SIZE = 10 * 1024 * 1024
MAX_FILES = 5
ALLOWED_REF_EXTENSIONS = {'.pdf', '.docx', '.pptx', '.txt', '.md', '.csv', '.xlsx'}


def _extract_reference_bytes(filename: str, content: bytes) -> str:
    ext = Path(filename).suffix.lower()
    buf = io.BytesIO(content)
    if ext == '.pdf':
        reader = PdfReader(buf)
        return '\n'.join(page.extract_text() or '' for page in reader.pages)
    if ext == '.docx':
        doc = Document(buf)
        parts = [p.text for p in doc.paragraphs if p.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                cells = [c.text.strip() for c in row.cells if c.text.strip()]
                if cells:
                    parts.append(' | '.join(cells))
        return '\n'.join(parts)
    if ext == '.pptx':
        prs = PptxPresentation(buf)
        lines: list[str] = []
        for idx, slide in enumerate(prs.slides, start=1):
            slide_texts = [s.text.strip() for s in slide.shapes if s.has_text_frame and s.text.strip()]
            if slide_texts:
                lines.append(f'Slide {idx}: ' + ' | '.join(slide_texts))
        return '\n'.join(lines)
    if ext in ('.txt', '.md'):
        return content.decode('utf-8-sig', errors='replace')
    if ext == '.csv':
        df = pd.read_csv(buf)
        summary = f'CSV ({len(df)} rows, {len(df.columns)} columns): {", ".join(map(str, df.columns))}\n'
        return summary + df.head(60).to_csv(index=False)
    if ext == '.xlsx':
        df = pd.read_excel(buf)
        summary = f'Spreadsheet ({len(df)} rows, {len(df.columns)} columns): {", ".join(map(str, df.columns))}\n'
        return summary + df.head(60).to_csv(index=False)
    raise ValueError(f'Unsupported reference file type: {ext}')


def _safe_filename(title: str, ext: str) -> str:
    slug = re.sub(r'[^a-zA-Z0-9_\-\s]+', '', title or 'presentation').strip()
    slug = re.sub(r'\s+', '_', slug)[:64] or 'AXIS_Presentation'
    return f'{slug}.{ext}'


def _sse(event: str, payload: dict[str, Any]) -> str:
    return f'event: {event}\ndata: {json.dumps(payload, ensure_ascii=False)}\n\n'


def _assemble_presentation(
    req: GeneratePresentationRequest,
    plan_title: str,
    plan_description: str,
    recommended_theme: str,
    generated_slides: list[Any],
) -> dict[str, Any]:
    chosen_theme_id = (req.config.theme or '').strip() or 'normal'
    theme_dict = get_theme(chosen_theme_id, custom_background=req.config.customBackground)
    dims = get_dimensions(req.config.aspectRatio)

    slides = [
        build_slide_from_content(
            slide_content,
            theme=theme_dict,
            aspect_ratio=req.config.aspectRatio,
            slide_index=idx,
        )
        for idx, slide_content in enumerate(generated_slides)
    ]

    now = time.time()
    pres = PresentationModel(
        id=uuid.uuid4().hex,
        title=plan_title or 'Untitled Presentation',
        description=plan_description or '',
        aspectRatio=req.config.aspectRatio,
        dimensions=Dimensions(**dims),
        theme=ThemeConfig(**theme_dict),
        config=req.config,
        slides=slides,
        sourceFiles=list(req.sourceFiles or []),
        aiHistory=[
            {
                'id': uuid.uuid4().hex[:10],
                'role': 'user',
                'content': req.prompt.strip() or 'Generate presentation from attached reference files',
                'scope': 'entire_presentation',
                'timestamp': now,
            },
            {
                'id': uuid.uuid4().hex[:10],
                'role': 'assistant',
                'content': f'Created "{plan_title}" with {len(slides)} slides using the {theme_dict["name"]} theme.',
                'scope': 'entire_presentation',
                'timestamp': now,
            },
        ],
        createdAt=now,
        updatedAt=now,
    )
    validated = validate_and_sanitize_presentation(pres.model_dump())
    return save_presentation(validated.model_dump())


@router.get('/themes')
def get_themes_and_layouts():
    return {
        'themes': list(THEMES.values()),
        'layouts': LAYOUT_CATALOG,
    }


@router.get('')
def api_list_presentations():
    return {'presentations': list_presentations()}


@router.post('/blank')
def api_create_blank(req: CreateBlankRequest):
    pres = build_blank_presentation(
        req.title,
        req.aspectRatio,
        req.theme or 'normal',
        custom_background=req.customBackground,
    )
    saved = save_presentation(pres.model_dump())
    return {'success': True, 'presentation': saved}


@router.post('/extract')
async def api_extract_reference_files(files: list[UploadFile] = File(...)):
    if not 1 <= len(files) <= MAX_FILES:
        raise HTTPException(400, f'Attach between 1 and {MAX_FILES} reference files.')

    extracted_items: list[dict[str, Any]] = []
    combined_parts: list[str] = []

    for f in files:
        filename = Path(f.filename or 'document').name
        ext = Path(filename).suffix.lower()
        if ext not in ALLOWED_REF_EXTENSIONS:
            raise HTTPException(
                400,
                f'Unsupported file "{filename}". Supported formats: PDF, DOCX, PPTX, TXT, MD, CSV, XLSX.',
            )
        content = await f.read(MAX_FILE_SIZE + 1)
        if not content:
            raise HTTPException(400, f'File "{filename}" is empty.')
        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(413, f'File "{filename}" exceeds the 10 MB limit.')

        try:
            text = await run_in_threadpool(_extract_reference_bytes, filename, content)
        except Exception as exc:
            logger.exception('Failed to extract reference file %s', filename)
            raise HTTPException(400, f'Could not extract readable text from "{filename}": {exc}')

        cleaned = text.strip()[:60000]
        extracted_items.append({
            'filename': filename,
            'characters': len(cleaned),
            'hasText': bool(cleaned),
        })
        if cleaned:
            combined_parts.append(f'=== Source File: {filename} ===\n{cleaned}')

    combined = '\n\n'.join(combined_parts)
    return {
        'success': True,
        'files': extracted_items,
        'extractedText': combined,
    }


@router.post('/generate')
async def api_generate_presentation(req: GeneratePresentationRequest):
    if not req.prompt.strip() and not req.referenceText.strip():
        raise HTTPException(400, 'Please describe your presentation or attach a reference document.')

    plan = await run_in_threadpool(
        presentation_ai_service.plan_outline,
        req.prompt,
        req.config,
        req.referenceText,
        req.sourceFiles,
        req.explicitFields,
    )
    deck = await run_in_threadpool(
        presentation_ai_service.generate_slides_from_plan,
        plan,
        req.prompt,
        req.config,
        req.referenceText,
        req.sourceFiles,
        req.explicitFields,
    )
    saved = await run_in_threadpool(
        _assemble_presentation,
        req,
        deck.title or plan.title,
        deck.description or plan.description,
        plan.recommendedTheme,
        deck.slides,
    )
    return {'success': True, 'presentation': saved}


@router.post('/generate/stream')
async def api_generate_presentation_stream(req: GeneratePresentationRequest, request: Request):
    """Stream real presentation generation lifecycle stages as Server-Sent Events (SSE)."""
    if not req.prompt.strip() and not req.referenceText.strip():
        raise HTTPException(400, 'Please describe your presentation or attach a reference document.')

    async def event_stream():
        try:
            # Stage 1: Understanding requirements
            yield _sse('stage', {
                'id': 'requirements',
                'status': 'in_progress',
                'message': 'Validating prompt and presentation preferences...',
            })
            if await request.is_disconnected():
                return
            type_summary = req.config.presentationType or 'General'
            yield _sse('stage', {
                'id': 'requirements',
                'status': 'completed',
                'message': f'{type_summary} deck · {req.config.aspectRatio} · {req.config.language}',
            })

            # Stage 2: Reference documents
            has_refs = bool(req.referenceText.strip())
            if has_refs:
                yield _sse('stage', {
                    'id': 'documents',
                    'status': 'completed',
                    'message': f'Prepared {len(req.sourceFiles) or 1} reference document(s) ({len(req.referenceText):,} chars).',
                })
            else:
                yield _sse('stage', {
                    'id': 'documents',
                    'status': 'skipped',
                    'message': 'No reference documents attached.',
                })

            if await request.is_disconnected():
                return

            # Stage 3: Planning presentation structure (Real Gemini Call #1)
            yield _sse('stage', {
                'id': 'planning',
                'status': 'in_progress',
                'message': 'Planning slide sequence and visual layouts with AXIS AI...',
            })
            plan = await run_in_threadpool(
                presentation_ai_service.plan_outline,
                req.prompt,
                req.config,
                req.referenceText,
                req.sourceFiles,
                req.explicitFields,
            )
            if await request.is_disconnected():
                return
            yield _sse('stage', {
                'id': 'planning',
                'status': 'completed',
                'message': f'Planned "{plan.title}" across {len(plan.slides)} slides.',
            })

            # Stage 4: Generating slide content (Real Gemini Call #2)
            yield _sse('stage', {
                'id': 'content',
                'status': 'in_progress',
                'message': f'Writing content, visuals, and notes for {len(plan.slides)} slides...',
            })
            deck = await run_in_threadpool(
                presentation_ai_service.generate_slides_from_plan,
                plan,
                req.prompt,
                req.config,
                req.referenceText,
                req.sourceFiles,
                req.explicitFields,
            )
            if await request.is_disconnected():
                return
            yield _sse('stage', {
                'id': 'content',
                'status': 'completed',
                'message': f'Generated structured content for {len(deck.slides)} slides.',
            })

            # Stage 5: Preparing slide layouts
            yield _sse('stage', {
                'id': 'layouts',
                'status': 'in_progress',
                'message': 'Applying theme styling and positioning slide elements...',
            })
            # Stage 6 & 7: Validating & saving
            saved = await run_in_threadpool(
                _assemble_presentation,
                req,
                deck.title or plan.title,
                deck.description or plan.description,
                plan.recommendedTheme,
                deck.slides,
            )
            yield _sse('stage', {
                'id': 'layouts',
                'status': 'completed',
                'message': f'Positioned elements with {saved["theme"]["name"]} theme.',
            })

            yield _sse('stage', {
                'id': 'validation',
                'status': 'completed',
                'message': f'Validated {len(saved["slides"])} slides and saved to workspace.',
            })

            yield _sse('stage', {
                'id': 'opening',
                'status': 'completed',
                'message': 'Opening Presentation Studio.',
            })

            yield _sse('complete', {'presentation': saved})

        except HTTPException as exc:
            yield _sse('error', {'status': exc.status_code, 'detail': exc.detail})
        except Exception as exc:
            logger.exception('Presentation stream failed')
            yield _sse('error', {'status': 500, 'detail': f'Presentation generation failed: {exc}'})

    return StreamingResponse(
        event_stream(),
        media_type='text/event-stream',
        headers={
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'X-Accel-Buffering': 'no',
        },
    )


@router.post('/ai-edit')
async def api_ai_edit(req: AIEditRequest):
    result = await run_in_threadpool(presentation_ai_service.edit_presentation, req)
    return {'success': True, **result}


@router.post('/speaker-notes')
async def api_generate_speaker_notes(req: SpeakerNotesRequest):
    notes = await run_in_threadpool(presentation_ai_service.generate_speaker_notes, req)
    return {'success': True, 'notes': notes}


@router.post('/export/pptx')
async def api_export_pptx_payload(payload: dict[str, Any]):
    try:
        buf = await run_in_threadpool(export_presentation_to_pptx, payload)
    except Exception as exc:
        logger.exception('PPTX export failed')
        raise HTTPException(400, f'Could not export presentation to PowerPoint: {exc}')

    filename = _safe_filename(payload.get('title', 'AXIS_Presentation'), 'pptx')
    return StreamingResponse(
        buf,
        media_type='application/vnd.openxmlformats-officedocument.presentationml.presentation',
        headers={'Content-Disposition': f'attachment; filename="{filename}"'},
    )


@router.post('/bulk-delete')
def api_bulk_delete_presentations(req: BulkDeleteRequest):
    if not req.ids:
        raise HTTPException(400, 'Select at least one presentation to delete.')
    deleted_ids: list[str] = []
    for pres_id in req.ids[:100]:
        try:
            delete_presentation(pres_id)
            deleted_ids.append(pres_id)
        except HTTPException:
            continue
    return {'success': True, 'deletedIds': deleted_ids, 'deletedCount': len(deleted_ids)}


@router.post('')
def api_save_presentation(payload: dict[str, Any]):
    try:
        validated = validate_and_sanitize_presentation(payload)
    except Exception as exc:
        raise HTTPException(400, f'Invalid presentation data: {exc}')
    saved = save_presentation(validated.model_dump())
    return {'success': True, 'presentation': saved}


@router.get('/{pres_id}')
def api_get_presentation(pres_id: str):
    return {'presentation': get_presentation(pres_id)}


@router.put('/{pres_id}')
def api_update_presentation(pres_id: str, payload: dict[str, Any]):
    # Verify exists or update under same ID
    payload = dict(payload)
    payload['id'] = pres_id
    try:
        validated = validate_and_sanitize_presentation(payload)
    except Exception as exc:
        raise HTTPException(400, f'Invalid presentation data: {exc}')
    saved = save_presentation(validated.model_dump())
    return {'success': True, 'presentation': saved}


@router.patch('/{pres_id}/rename')
def api_rename_presentation(pres_id: str, req: RenamePresentationRequest):
    saved = rename_presentation(pres_id, req.title)
    return {'success': True, 'presentation': saved}


@router.post('/{pres_id}/duplicate')
def api_duplicate_presentation(pres_id: str):
    saved = duplicate_presentation(pres_id)
    return {'success': True, 'presentation': saved}


@router.delete('/{pres_id}')
def api_delete_presentation(pres_id: str):
    return delete_presentation(pres_id)


@router.get('/{pres_id}/export/pptx')
async def api_export_saved_pptx(pres_id: str):
    doc = get_presentation(pres_id)
    buf = await run_in_threadpool(export_presentation_to_pptx, doc)
    filename = _safe_filename(doc.get('title', 'AXIS_Presentation'), 'pptx')
    return StreamingResponse(
        buf,
        media_type='application/vnd.openxmlformats-officedocument.presentationml.presentation',
        headers={'Content-Disposition': f'attachment; filename="{filename}"'},
    )


@router.get('/{pres_id}/export/json')
def api_export_saved_json(pres_id: str):
    doc = get_presentation(pres_id)
    filename = _safe_filename(doc.get('title', 'AXIS_Presentation'), 'json')
    return JSONResponse(
        content=doc,
        headers={'Content-Disposition': f'attachment; filename="{filename}"'},
    )
