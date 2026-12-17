"""Document Studio endpoints integrated from Axis_AI."""
import logging
import os
from io import BytesIO
from pathlib import Path
from typing import Any

from docx import Document
from fastapi import APIRouter, File, HTTPException, UploadFile
from pydantic import BaseModel, Field
from pypdf import PdfReader
from starlette.concurrency import run_in_threadpool

router = APIRouter(tags=['documents'])
logger = logging.getLogger(__name__)
MAX_FILE_SIZE = 10 * 1024 * 1024
ALLOWED_EXTENSIONS = {'.pdf', '.docx'}


class DocumentRequest(BaseModel):
    task: str = 'generate'
    template: str = 'General Document'
    prompt: str
    files: list[str] = Field(default_factory=list)
    preferences: dict[str, Any] = Field(default_factory=dict)


class DocumentTransformRequest(BaseModel):
    content: str
    instruction: str = ''
    language: str = ''
    preferences: dict[str, Any] = Field(default_factory=dict)


def format_preferences(preferences: dict[str, Any]) -> str:
    cleaned = {
        key: str(value).strip()
        for key, value in (preferences or {}).items()
        if value is not None and str(value).strip()
    }
    if not cleaned:
        return 'None specified.'
    return '\n'.join(f'- {key.replace("_", " ").title()}: {value}' for key, value in cleaned.items())


def generate_content(instructions: str) -> str:
    api_key = os.getenv('GEMINI_API_KEY')
    if not api_key:
        raise HTTPException(503, 'Set GEMINI_API_KEY in backend/.env for document generation.')
    try:
        from google import genai
        with genai.Client(api_key=api_key) as client:
            response = client.models.generate_content(
                model=os.getenv('GEMINI_MODEL', 'gemini-3.5-flash-lite'),
                contents=instructions,
            )
        if not response.text:
            raise ValueError('Gemini returned no text')
        return response.text
    except HTTPException:
        raise
    except Exception:
        logger.exception('Gemini document request failed')
        raise HTTPException(502, 'AI document request failed. Please check the backend logs.')


def extract_docx_text(content: bytes) -> str:
    document = Document(BytesIO(content))
    parts = [paragraph.text for paragraph in document.paragraphs if paragraph.text.strip()]
    for table in document.tables:
        for row in table.rows:
            cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if cells:
                parts.append(' | '.join(cells))
    return '\n'.join(parts)


@router.post('/api/documents/generate')
def generate_document(request: DocumentRequest):
    if not request.prompt.strip():
        raise HTTPException(400, 'Please enter a prompt.')

    file_list = ', '.join(request.files) if request.files else 'None'
    instructions = f"""You are AXIS AI, an intelligent office document generation assistant.

Generate a complete, professional document based on the user's request.

Task: {request.task}
Document Template: {request.template}
Attached Files: {file_list}
User Prompt:
{request.prompt}

User Preferences:
{format_preferences(request.preferences)}

Requirements:
- Follow the selected document template.
- Apply the requested tone, style, language and audience.
- Organize the content using appropriate Markdown headings and lists where helpful.
- Incorporate any requested structure, keywords, examples or additional context.
- Ensure clarity, correctness and professional formatting.
- Generate complete and useful content."""

    return {
        'success': True,
        'message': 'Document generated successfully!',
        'generated_content': generate_content(instructions),
    }


@router.post('/api/documents/extract')
async def extract_document(file: UploadFile = File(...)):
    filename = file.filename or ''
    extension = Path(filename).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(400, 'Only PDF and DOCX files are supported.')

    content = await file.read(MAX_FILE_SIZE + 1)
    if not content:
        raise HTTPException(400, 'The uploaded file is empty.')
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(413, 'File size must not exceed 10 MB.')

    def extract() -> str:
        if extension == '.pdf':
            pdf = PdfReader(BytesIO(content))
            return '\n'.join(page.extract_text() or '' for page in pdf.pages)
        return extract_docx_text(content)

    try:
        text = await run_in_threadpool(extract)
    except Exception:
        logger.exception('Document extraction failed')
        raise HTTPException(400, 'Could not extract text from the uploaded document.')

    if not text.strip():
        return {
            'success': True,
            'filename': filename,
            'extracted_text': '',
            'message': 'No readable text found. This may be a scanned document requiring OCR.',
        }

    return {
        'success': True,
        'filename': filename,
        'extracted_text': text,
        'message': 'Document text extracted successfully!',
    }


@router.post('/api/documents/refine')
def refine_document(request: DocumentTransformRequest):
    if not request.content.strip():
        raise HTTPException(400, 'Please provide document content to refine.')
    if not request.instruction.strip():
        raise HTTPException(400, 'Please describe how you want to improve the document.')

    instructions = f"""You are AXIS AI, an intelligent document refinement assistant.

Improve the following document according to the user's instructions.

DOCUMENT:
{request.content}

REFINEMENT INSTRUCTIONS:
{request.instruction}

PREFERENCES:
{format_preferences(request.preferences)}

Requirements:
- Preserve the original meaning and important information.
- Apply the requested improvements carefully.
- Improve clarity, grammar, structure and readability.
- Maintain a professional and consistent writing style.
- Return only the refined document."""

    return {
        'success': True,
        'message': 'Document refined successfully!',
        'generated_content': generate_content(instructions),
    }


@router.post('/api/documents/translate')
def translate_document(request: DocumentTransformRequest):
    if not request.content.strip():
        raise HTTPException(400, 'Please provide document content to translate.')
    if not request.language.strip():
        raise HTTPException(400, 'Please select a target language.')

    extra_notes = f'\nADDITIONAL TRANSLATION INSTRUCTIONS:\n{request.instruction.strip()}\n' if request.instruction.strip() else ''
    instructions = f"""You are AXIS AI, a professional document translation assistant.

Translate the following document into {request.language}.

DOCUMENT:
{request.content}
{extra_notes}
PREFERENCES:
{format_preferences(request.preferences)}

Requirements:
- Preserve the original meaning and intent.
- Maintain the document's structure and headings.
- Keep names, dates, numbers and technical terms accurate.
- Use natural, grammatically correct language.
- Do not summarize or omit any information.
- Return only the translated document."""

    return {
        'success': True,
        'message': 'Document translated successfully!',
        'generated_content': generate_content(instructions),
    }

