/**
 * Presentation export utilities:
 * - Editable PowerPoint (.pptx) via backend python-pptx service
 * - Multi-page slide-accurate PDF (.pdf) via offscreen SlideRenderer + html2canvas + jsPDF
 * - Structured Presentation JSON (.json)
 * - Individual Slide PNG (.png)
 */

import { fetchPptxBlob } from './api';

function safeSlug(title) {
  return (
    (title || 'AXIS_Presentation')
      .replace(/[^a-zA-Z0-9_\-\s]+/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 64) || 'AXIS_Presentation'
  );
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function exportPresentationPptx(presentation) {
  const blob = await fetchPptxBlob(presentation);
  triggerDownload(blob, `${safeSlug(presentation.title)}.pptx`);
}

export function exportPresentationJson(presentation) {
  const blob = new Blob([JSON.stringify(presentation, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  triggerDownload(blob, `${safeSlug(presentation.title)}.json`);
}

async function captureSlideNodeToDataUrl(node, width, height) {
  const html2canvasMod = await import('html2canvas');
  const html2canvas = html2canvasMod.default || html2canvasMod;
  const canvas = await html2canvas(node, {
    width,
    height,
    scale: 2,
    useCORS: true,
    backgroundColor: null,
    logging: false,
  });
  return canvas.toDataURL('image/png', 1.0);
}

export async function exportSingleSlidePng(presentation, slideIndex, renderSlideNode) {
  const dims = presentation.dimensions || { width: 960, height: 540 };
  const slide = presentation.slides?.[slideIndex];
  if (!slide) throw new Error('No slide selected for image export.');

  const { node, cleanup } = await renderSlideNode(slide);
  try {
    const dataUrl = await captureSlideNodeToDataUrl(node, dims.width, dims.height);
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    triggerDownload(blob, `${safeSlug(presentation.title)}_slide_${slideIndex + 1}.png`);
  } finally {
    cleanup();
  }
}

export async function exportPresentationPdf(presentation, renderSlideNode, onProgress) {
  const slides = presentation.slides || [];
  if (!slides.length) throw new Error('Presentation has no slides to export.');

  const dims = presentation.dimensions || { width: 960, height: 540 };
  const jspdfMod = await import('jspdf');
  const JsPDF = jspdfMod.jsPDF || jspdfMod.default;

  const pdf = new JsPDF({
    orientation: 'landscape',
    unit: 'px',
    format: [dims.width, dims.height],
    hotfixes: ['px_scaling'],
  });

  for (let i = 0; i < slides.length; i += 1) {
    if (onProgress) onProgress(i + 1, slides.length);
    const { node, cleanup } = await renderSlideNode(slides[i]);
    try {
      const dataUrl = await captureSlideNodeToDataUrl(node, dims.width, dims.height);
      if (i > 0) {
        pdf.addPage([dims.width, dims.height], 'landscape');
      }
      pdf.addImage(dataUrl, 'PNG', 0, 0, dims.width, dims.height, undefined, 'FAST');
    } finally {
      cleanup();
    }
  }

  pdf.save(`${safeSlug(presentation.title)}.pdf`);
}
