/** API service layer for AXIS Presentation AI Studio. */

const BASE = '/api/presentations';

async function parseJson(response, fallbackMsg) {
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('Cannot reach the presentation backend. Start the backend server and try again.');
  }
  if (!response.ok) {
    throw new Error(data.detail || fallbackMsg || 'Request failed.');
  }
  return data;
}

export async function listPresentations() {
  const r = await fetch(BASE);
  const d = await parseJson(r, 'Could not load presentations.');
  return d.presentations || [];
}

export async function getPresentation(id) {
  const r = await fetch(`${BASE}/${encodeURIComponent(id)}`);
  const d = await parseJson(r, 'Could not open presentation.');
  return d.presentation;
}

export async function createBlankPresentation({
  title,
  aspectRatio,
  theme,
  customBackground = '',
}) {
  const r = await fetch(`${BASE}/blank`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, aspectRatio, theme: theme || 'normal', customBackground }),
  });
  const d = await parseJson(r, 'Could not create blank presentation.');
  return d.presentation;
}

export async function savePresentation(presentation) {
  const isExisting = Boolean(presentation?.id && /^[a-f0-9]{32}$/.test(presentation.id));
  const url = isExisting ? `${BASE}/${presentation.id}` : BASE;
  const method = isExisting ? 'PUT' : 'POST';
  const r = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(presentation),
  });
  const d = await parseJson(r, 'Could not save presentation.');
  return d.presentation;
}

export async function renamePresentation(id, title) {
  const r = await fetch(`${BASE}/${encodeURIComponent(id)}/rename`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  });
  const d = await parseJson(r, 'Could not rename presentation.');
  return d.presentation;
}

export async function duplicatePresentation(id) {
  const r = await fetch(`${BASE}/${encodeURIComponent(id)}/duplicate`, {
    method: 'POST',
  });
  const d = await parseJson(r, 'Could not duplicate presentation.');
  return d.presentation;
}

export async function deletePresentation(id) {
  const r = await fetch(`${BASE}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return parseJson(r, 'Could not delete presentation.');
}

export async function bulkDeletePresentations(ids) {
  const r = await fetch(`${BASE}/bulk-delete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids }),
  });
  return parseJson(r, 'Could not delete selected presentations.');
}

export async function extractReferenceFiles(files, signal) {
  const formData = new FormData();
  files.forEach((f) => formData.append('files', f));
  const r = await fetch(`${BASE}/extract`, {
    method: 'POST',
    body: formData,
    signal,
  });
  return parseJson(r, 'Could not extract text from uploaded reference files.');
}

/**
 * Stream real presentation generation stages from FastAPI SSE endpoint.
 * Supports real cancellation via AbortSignal.
 */
export async function generatePresentationStream(payload, { onStage, signal }) {
  const response = await fetch(`${BASE}/generate/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    let detail = 'Presentation generation failed.';
    try {
      const err = await response.json();
      detail = err.detail || detail;
    } catch {
      // ignore parse failure
    }
    throw new Error(detail);
  }

  if (!response.body) {
    throw new Error('Streaming response is not supported by this browser.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalPresentation = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIndex = buffer.indexOf('\n\n');
    while (sepIndex !== -1) {
      const rawBlock = buffer.slice(0, sepIndex).trim();
      buffer = buffer.slice(sepIndex + 2);
      sepIndex = buffer.indexOf('\n\n');

      if (!rawBlock) continue;
      let eventType = 'message';
      let dataStr = '';
      for (const line of rawBlock.split('\n')) {
        if (line.startsWith('event:')) {
          eventType = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataStr += line.slice(5).trim();
        }
      }
      if (!dataStr) continue;
      let parsed;
      try {
        parsed = JSON.parse(dataStr);
      } catch {
        continue;
      }

      if (eventType === 'stage' && onStage) {
        onStage(parsed);
      } else if (eventType === 'error') {
        throw new Error(parsed.detail || 'Presentation generation failed.');
      } else if (eventType === 'complete') {
        finalPresentation = parsed.presentation;
      }
    }
  }

  if (!finalPresentation) {
    throw new Error('Presentation generation ended before completing. Please try again.');
  }
  return finalPresentation;
}

export async function requestAIEdit(payload, signal) {
  const r = await fetch(`${BASE}/ai-edit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  return parseJson(r, 'AI edit request failed.');
}

export async function generateSpeakerNotes(payload) {
  const r = await fetch(`${BASE}/speaker-notes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const d = await parseJson(r, 'Could not generate speaker notes.');
  return d.notes || [];
}

export async function fetchPptxBlob(presentation) {
  const r = await fetch(`${BASE}/export/pptx`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(presentation),
  });
  if (!r.ok) {
    let detail = 'PowerPoint export failed.';
    try {
      const j = await r.json();
      detail = j.detail || detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  return r.blob();
}
