/**
 * Single-source-of-truth presentation state helpers, undo/redo history,
 * layout switching, theme application, scoped AI patch application, and draft recovery.
 */

export const MAX_HISTORY = 50;
const DRAFT_PREFIX = 'axis-presentation-draft-';
const LAST_DRAFT_META_KEY = 'axis-presentation-last-draft';

export function uid(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export function clonePresentation(pres) {
  return JSON.parse(JSON.stringify(pres));
}

export function saveLocalDraft(pres) {
  if (!pres?.id) return;
  try {
    const payload = {
      id: pres.id,
      title: pres.title || 'Untitled Presentation',
      savedAt: Date.now(),
      presentation: pres,
    };
    localStorage.setItem(DRAFT_PREFIX + pres.id, JSON.stringify(payload));
    localStorage.setItem(
      LAST_DRAFT_META_KEY,
      JSON.stringify({ id: pres.id, title: payload.title, savedAt: payload.savedAt })
    );
  } catch {
    // Ignore localStorage quota errors (e.g., large embedded images)
  }
}

export function clearLocalDraft(id) {
  if (!id) return;
  try {
    localStorage.removeItem(DRAFT_PREFIX + id);
    const meta = getLastLocalDraftMeta();
    if (meta?.id === id) {
      localStorage.removeItem(LAST_DRAFT_META_KEY);
    }
  } catch {
    // ignore
  }
}

export function getLastLocalDraftMeta() {
  try {
    const raw = localStorage.getItem(LAST_DRAFT_META_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function loadLocalDraft(id) {
  if (!id) return null;
  try {
    const raw = localStorage.getItem(DRAFT_PREFIX + id);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function createElementTemplate(
  type,
  theme,
  dimensions = { width: 960, height: 540 },
  maxZ = 2,
  options = {}
) {
  const t = theme || {};
  const w = dimensions.width || 960;
  const h = dimensions.height || 540;
  const zIndex = maxZ + 1;

  if (type === 'text') {
    return {
      id: uid('el'),
      type: 'text',
      role: 'body',
      x: 80,
      y: Math.round(h * 0.35),
      width: 420,
      height: 84,
      zIndex,
      opacity: 1,
      rotation: 0,
      text: 'Click to edit text',
      items: [],
      ordered: false,
      shapeType: 'rectangle',
      style: {
        fontFamily: t.bodyFont || 'Calibri',
        fontSize: 18,
        fontWeight: 'normal',
        fontStyle: 'normal',
        textDecoration: 'none',
        color: t.text || '#1C2420',
        textAlign: 'left',
        lineHeight: 1.45,
        backgroundColor: 'transparent',
        borderColor: 'transparent',
        borderWidth: 0,
        borderRadius: 6,
        padding: 8,
      },
    };
  }

  if (type === 'bullets') {
    return {
      id: uid('el'),
      type: 'bullets',
      role: 'bullets',
      x: 80,
      y: Math.round(h * 0.28),
      width: 480,
      height: 200,
      zIndex,
      opacity: 1,
      rotation: 0,
      text: '',
      items: ['First key point', 'Second supporting insight', 'Third recommended action'],
      ordered: false,
      shapeType: 'rectangle',
      style: {
        fontFamily: t.bodyFont || 'Calibri',
        fontSize: 16,
        fontWeight: 'normal',
        fontStyle: 'normal',
        textDecoration: 'none',
        color: t.text || '#1C2420',
        textAlign: 'left',
        lineHeight: 1.55,
        backgroundColor: 'transparent',
        borderColor: 'transparent',
        borderWidth: 0,
        borderRadius: 6,
        padding: 8,
      },
    };
  }

  if (type === 'shape') {
    const shapeType = options.shapeType || 'roundedRect';
    const isLine = shapeType === 'line';
    const isCircle = shapeType === 'circle';
    const isArrow = shapeType === 'arrow';
    return {
      id: uid('el'),
      type: 'shape',
      role: isLine ? 'accent' : 'card',
      x: isLine ? 80 : Math.round(w * 0.42),
      y: Math.round(h * 0.34),
      width: isLine ? 420 : isCircle ? 150 : isArrow ? 180 : 240,
      height: isLine ? 4 : isCircle ? 150 : isArrow ? 68 : 140,
      zIndex,
      opacity: 1,
      rotation: 0,
      text: '',
      items: [],
      ordered: false,
      shapeType,
      style: {
        fontFamily: t.bodyFont || 'Calibri',
        fontSize: 15,
        fontWeight: 'normal',
        fontStyle: 'normal',
        textDecoration: 'none',
        color: t.text || '#1C2420',
        textAlign: 'center',
        lineHeight: 1.4,
        backgroundColor: isLine || isArrow ? t.primary || '#234F39' : t.surface || '#F5F7F4',
        borderColor: isLine ? 'transparent' : t.primary || '#234F39',
        borderWidth: isLine || isArrow ? 0 : 1.5,
        borderRadius: shapeType === 'rectangle' ? 0 : isLine ? 2 : 10,
        padding: isLine ? 0 : 12,
      },
    };
  }

  if (type === 'table') {
    return {
      id: uid('el'),
      type: 'table',
      role: 'table',
      x: 64,
      y: Math.round(h * 0.25),
      width: w - 128,
      height: 240,
      zIndex,
      opacity: 1,
      rotation: 0,
      text: '',
      items: [],
      ordered: false,
      shapeType: 'rectangle',
      table: {
        headers: ['Category', 'Metric', 'Notes'],
        rows: [
          ['Item 1', 'Enter value', 'Add context'],
          ['Item 2', 'Enter value', 'Add context'],
          ['Item 3', 'Enter value', 'Add context'],
        ],
        headerBg: t.primary || '#234F39',
        headerColor: '#FFFFFF',
        striped: true,
      },
      style: {
        fontFamily: t.bodyFont || 'Calibri',
        fontSize: 13.5,
        fontWeight: 'normal',
        fontStyle: 'normal',
        textDecoration: 'none',
        color: t.text || '#1C2420',
        textAlign: 'left',
        lineHeight: 1.4,
        backgroundColor: t.surface || '#F5F7F4',
        borderColor: t.border || '#DCE4DC',
        borderWidth: 1,
        borderRadius: 8,
        padding: 0,
      },
    };
  }

  if (type === 'chart') {
    return {
      id: uid('el'),
      type: 'chart',
      role: 'chart',
      x: 64,
      y: Math.round(h * 0.22),
      width: 520,
      height: 310,
      zIndex,
      opacity: 1,
      rotation: 0,
      text: '',
      items: [],
      ordered: false,
      shapeType: 'rectangle',
      chart: {
        chartType: 'bar',
        title: 'Editable Chart (Replace with your data)',
        categories: ['Q1', 'Q2', 'Q3', 'Q4'],
        series: [{ name: 'Series 1', values: [25, 40, 35, 55] }],
        showLegend: true,
        unit: '',
      },
      style: {
        fontFamily: t.bodyFont || 'Calibri',
        fontSize: 13,
        fontWeight: 'normal',
        fontStyle: 'normal',
        textDecoration: 'none',
        color: t.text || '#1C2420',
        textAlign: 'left',
        lineHeight: 1.4,
        backgroundColor: t.surface || '#F5F7F4',
        borderColor: t.border || '#DCE4DC',
        borderWidth: 1,
        borderRadius: 10,
        padding: 14,
      },
    };
  }

  // image
  return {
    id: uid('el'),
    type: 'image',
    role: 'image',
    x: Math.round(w * 0.54),
    y: Math.round(h * 0.22),
    width: 360,
    height: 280,
    zIndex,
    opacity: 1,
    rotation: 0,
    text: '',
    items: [],
    ordered: false,
    shapeType: 'rectangle',
    image: {
      src: '',
      alt: 'Slide visual',
      caption: 'Click to upload an image',
      visualPrompt: 'Upload an image from your device to place on this slide.',
      isPlaceholder: true,
      fit: 'cover',
    },
    style: {
      fontFamily: t.bodyFont || 'Calibri',
      fontSize: 13,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      color: t.mutedText || '#64726A',
      textAlign: 'center',
      lineHeight: 1.4,
      backgroundColor: t.surface || '#F5F7F4',
      borderColor: t.border || '#DCE4DC',
      borderWidth: 1.5,
      borderRadius: 10,
      padding: 14,
    },
  };
}

export function createNewSlide(layout, theme, dimensions = { width: 960, height: 540 }) {
  const t = theme || {};
  const w = dimensions.width || 960;
  const h = dimensions.height || 540;
  const slideId = uid('slide');

  if (layout === 'blank') {
    return {
      id: slideId,
      layout: 'blank',
      title: 'Blank Slide',
      subtitle: '',
      backgroundColor: t.background || '#FFFFFF',
      speakerNotes: '',
      sourceReferences: [],
      elements: [],
    };
  }

  if (layout === 'title') {
    return {
      id: slideId,
      layout: 'title',
      title: 'Section Title',
      subtitle: 'Add a concise subtitle or key framing message',
      backgroundColor: t.background || '#FFFFFF',
      speakerNotes: '',
      sourceReferences: [],
      elements: [
        {
          id: uid('el'),
          type: 'shape',
          role: 'accent',
          shapeType: 'rectangle',
          x: 0,
          y: 0,
          width: 14,
          height: h,
          zIndex: 1,
          opacity: 1,
          rotation: 0,
          text: '',
          items: [],
          style: { backgroundColor: t.primary || '#234F39', borderColor: 'transparent', borderWidth: 0, borderRadius: 0, padding: 0, fontFamily: t.bodyFont || 'Calibri', fontSize: 14, color: t.text || '#1C2420', textAlign: 'left', lineHeight: 1.4, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none' },
        },
        {
          id: uid('el'),
          type: 'text',
          role: 'title',
          x: 68,
          y: Math.round(h * 0.3),
          width: w - 136,
          height: 108,
          zIndex: 2,
          opacity: 1,
          rotation: 0,
          text: 'Section Title',
          items: [],
          style: { fontFamily: t.headingFont || 'Calibri', fontSize: 40, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', color: t.text || '#1C2420', textAlign: 'left', lineHeight: 1.15, backgroundColor: 'transparent', borderColor: 'transparent', borderWidth: 0, borderRadius: 0, padding: 4 },
        },
        {
          id: uid('el'),
          type: 'text',
          role: 'subtitle',
          x: 68,
          y: Math.round(h * 0.3) + 116,
          width: w - 180,
          height: 64,
          zIndex: 2,
          opacity: 1,
          rotation: 0,
          text: 'Add a concise subtitle or key framing message',
          items: [],
          style: { fontFamily: t.bodyFont || 'Calibri', fontSize: 18, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', color: t.mutedText || '#64726A', textAlign: 'left', lineHeight: 1.45, backgroundColor: 'transparent', borderColor: 'transparent', borderWidth: 0, borderRadius: 0, padding: 4 },
        },
      ],
    };
  }

  const baseHeader = [
    {
      id: uid('el'),
      type: 'shape',
      role: 'accent',
      shapeType: 'rectangle',
      x: 48,
      y: 30,
      width: 46,
      height: 4,
      zIndex: 1,
      opacity: 1,
      rotation: 0,
      text: '',
      items: [],
      style: { backgroundColor: t.accent || '#3B7049', borderColor: 'transparent', borderWidth: 0, borderRadius: 2, padding: 0, fontFamily: t.bodyFont || 'Calibri', fontSize: 14, color: t.text || '#1C2420', textAlign: 'left', lineHeight: 1.4, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none' },
    },
    {
      id: uid('el'),
      type: 'text',
      role: 'title',
      x: 48,
      y: 40,
      width: w - 96,
      height: 48,
      zIndex: 2,
      opacity: 1,
      rotation: 0,
      text: layout === 'two_column' ? 'Two-Column Overview' : layout === 'chart' ? 'Data Overview' : layout === 'table' ? 'Structured Comparison' : layout === 'image_text' ? 'Visual Highlights' : 'New Slide',
      items: [],
      style: { fontFamily: t.headingFont || 'Calibri', fontSize: 28, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', color: t.text || '#1C2420', textAlign: 'left', lineHeight: 1.2, backgroundColor: 'transparent', borderColor: 'transparent', borderWidth: 0, borderRadius: 0, padding: 2 },
    },
  ];

  const contentTop = 104;
  const contentH = h - contentTop - 42;

  if (layout === 'two_column' || layout === 'comparison') {
    const colW = Math.floor((w - 96 - 24) / 2);
    return {
      id: slideId,
      layout,
      title: layout === 'comparison' ? 'Comparison' : 'Two-Column Overview',
      subtitle: '',
      backgroundColor: t.background || '#FFFFFF',
      speakerNotes: '',
      sourceReferences: [],
      elements: [
        ...baseHeader,
        createElementTemplate('shape', t, dimensions, 1),
        createElementTemplate('bullets', t, dimensions, 2),
        createElementTemplate('bullets', t, dimensions, 3),
      ].map((el, i) => {
        if (i === 2) return { ...el, x: 48, y: contentTop, width: colW, height: contentH, style: { ...el.style, borderColor: t.border || '#DCE4DC', borderWidth: 1 } };
        if (i === 3) return { ...el, x: 66, y: contentTop + 18, width: colW - 36, height: contentH - 36, items: ['Left column point 1', 'Left column point 2'] };
        if (i === 4) return { ...el, x: 48 + colW + 24, y: contentTop + 18, width: colW - 24, height: contentH - 36, items: ['Right column point 1', 'Right column point 2'] };
        return el;
      }),
    };
  }

  if (layout === 'chart') {
    const chartEl = createElementTemplate('chart', t, dimensions, 2);
    return {
      id: slideId,
      layout: 'chart',
      title: 'Data Overview',
      subtitle: '',
      backgroundColor: t.background || '#FFFFFF',
      speakerNotes: '',
      sourceReferences: [],
      elements: [
        ...baseHeader,
        { ...chartEl, x: 48, y: contentTop, width: w - 96, height: contentH },
      ],
    };
  }

  if (layout === 'table') {
    const tblEl = createElementTemplate('table', t, dimensions, 2);
    return {
      id: slideId,
      layout: 'table',
      title: 'Structured Comparison',
      subtitle: '',
      backgroundColor: t.background || '#FFFFFF',
      speakerNotes: '',
      sourceReferences: [],
      elements: [
        ...baseHeader,
        { ...tblEl, x: 48, y: contentTop, width: w - 96, height: contentH - 20 },
      ],
    };
  }

  if (layout === 'image_text') {
    const leftW = Math.floor((w - 96 - 24) * 0.52);
    const bullets = createElementTemplate('bullets', t, dimensions, 2);
    const img = createElementTemplate('image', t, dimensions, 3);
    return {
      id: slideId,
      layout: 'image_text',
      title: 'Visual Highlights',
      subtitle: '',
      backgroundColor: t.background || '#FFFFFF',
      speakerNotes: '',
      sourceReferences: [],
      elements: [
        ...baseHeader,
        { ...bullets, x: 48, y: contentTop + 4, width: leftW, height: contentH - 8 },
        { ...img, x: 48 + leftW + 24, y: contentTop, width: w - 96 - leftW - 24, height: contentH },
      ],
    };
  }

  const bullets = createElementTemplate('bullets', t, dimensions, 2);
  return {
    id: slideId,
    layout: 'title_content',
    title: 'New Slide',
    subtitle: '',
    backgroundColor: t.background || '#FFFFFF',
    speakerNotes: '',
    sourceReferences: [],
    elements: [
      ...baseHeader,
      { ...bullets, x: 48, y: contentTop + 4, width: w - 96, height: contentH - 8 },
    ],
  };
}

/** Apply a theme to a single slide without mutating unrelated slides. */
export function applyThemeToSlide(slide, theme) {
  const isDarkTheme = theme.id === 'technology' || theme.id === 'dark_professional';
  return {
    ...slide,
    backgroundColor: theme.background,
    elements: (slide.elements || []).map((el) => {
      const style = { ...(el.style || {}) };
      if (el.role === 'accent') {
        style.backgroundColor = theme.accent;
      } else if (el.role === 'card') {
        style.backgroundColor = theme.surface;
        style.borderColor = theme.border;
      } else if (el.role === 'badge') {
        style.backgroundColor = theme.primary;
        style.color = isDarkTheme ? '#0F172A' : '#FFFFFF';
        style.fontFamily = theme.bodyFont;
      } else if (el.role === 'title') {
        style.fontFamily = theme.headingFont;
        style.color = theme.text;
      } else if (el.role === 'subtitle' || el.role === 'footer') {
        style.fontFamily = theme.bodyFont;
        style.color = theme.mutedText;
      } else if (el.role === 'column_title' || el.role === 'metric') {
        style.fontFamily = theme.headingFont;
        style.color = theme.primary;
      } else if (el.type === 'text' || el.type === 'bullets') {
        style.fontFamily = theme.bodyFont;
        style.color = theme.text;
      } else if (el.type === 'chart' || el.type === 'image') {
        style.backgroundColor = theme.surface;
        style.borderColor = theme.border;
        style.color = el.type === 'image' ? theme.mutedText : theme.text;
        style.fontFamily = theme.bodyFont;
      } else if (el.type === 'table') {
        style.backgroundColor = theme.surface;
        style.borderColor = theme.border;
        style.color = theme.text;
        style.fontFamily = theme.bodyFont;
        return {
          ...el,
          style,
          table: el.table
            ? {
                ...el.table,
                headerBg: theme.primary,
                headerColor: isDarkTheme ? '#0F172A' : '#FFFFFF',
              }
            : el.table,
        };
      }
      return { ...el, style };
    }),
  };
}

/** Reflow an existing slide into a new layout while preserving user text, bullets, chart, table, and image. */
export function switchSlideLayout(slide, newLayout, theme, dimensions = { width: 960, height: 540 }) {
  const titleEl = slide.elements?.find((e) => e.role === 'title');
  const subtitleEl = slide.elements?.find((e) => e.role === 'subtitle');
  const bulletEls = (slide.elements || []).filter((e) => e.type === 'bullets');
  const bodyEls = (slide.elements || []).filter(
    (e) => e.type === 'text' && !['title', 'subtitle', 'footer', 'badge'].includes(e.role)
  );
  const existingChart = slide.elements?.find((e) => e.type === 'chart');
  const existingTable = slide.elements?.find((e) => e.type === 'table');
  const existingImage = slide.elements?.find((e) => e.type === 'image');

  const title = titleEl?.text || slide.title || 'Slide Title';
  const subtitle = subtitleEl?.text || slide.subtitle || '';
  const allBullets = bulletEls.flatMap((b) => b.items || []);
  const bodyText = bodyEls.map((b) => b.text).filter(Boolean).join('\n');

  const fresh = createNewSlide(newLayout, theme, dimensions);
  fresh.id = slide.id;
  fresh.title = title;
  fresh.subtitle = subtitle;
  fresh.backgroundColor = slide.backgroundColor || theme.background;
  fresh.speakerNotes = slide.speakerNotes || '';
  fresh.sourceReferences = slide.sourceReferences || [];

  // Re-populate preserved content into matching roles
  let bulletAssigned = false;
  fresh.elements = fresh.elements.map((el) => {
    if (el.role === 'title') return { ...el, text: title };
    if (el.role === 'subtitle' && subtitle) return { ...el, text: subtitle };
    if (el.type === 'bullets') {
      if (newLayout === 'two_column' || newLayout === 'comparison') {
        const half = Math.max(1, Math.ceil(allBullets.length / 2));
        if (!bulletAssigned) {
          bulletAssigned = true;
          return allBullets.length ? { ...el, items: allBullets.slice(0, half) } : el;
        }
        return allBullets.length > half ? { ...el, items: allBullets.slice(half) } : el;
      }
      if (allBullets.length) return { ...el, items: allBullets };
      if (bodyText) return { ...el, items: bodyText.split('\n').filter(Boolean) };
    }
    if (el.type === 'chart' && existingChart?.chart) {
      return { ...el, chart: existingChart.chart };
    }
    if (el.type === 'table' && existingTable?.table) {
      return { ...el, table: existingTable.table };
    }
    if (el.type === 'image' && existingImage?.image) {
      return { ...el, image: existingImage.image };
    }
    return el;
  });

  return fresh;
}

/** Check whether any slide element overflows the slide canvas boundaries. */
export function getOverflowElements(slide, dimensions = { width: 960, height: 540 }) {
  const w = dimensions.width || 960;
  const h = dimensions.height || 540;
  return (slide?.elements || []).filter((el) => {
    if (el.role === 'accent' && el.x === 0 && el.y === 0) return false;
    return el.x < 0 || el.y < 0 || el.x + el.width > w + 2 || el.y + el.height > h + 2;
  });
}

/** Apply validated AI edit operations strictly within scope. */
export function applyAIOperations(presentation, aiResult) {
  const next = clonePresentation(presentation);
  const ops = aiResult?.operations || {};
  const actionType = aiResult?.actionType;

  if (actionType === 'update_element' && ops.slideId && ops.elementPatch) {
    const patch = ops.elementPatch;
    next.slides = next.slides.map((slide) => {
      if (slide.id !== ops.slideId) return slide;
      return {
        ...slide,
        elements: (slide.elements || []).map((el) => {
          if (el.id !== patch.elementId) return el;
          const nextStyle = { ...(el.style || {}) };
          if (patch.color) nextStyle.color = patch.color;
          if (patch.backgroundColor) nextStyle.backgroundColor = patch.backgroundColor;
          if (typeof patch.fontSize === 'number') nextStyle.fontSize = patch.fontSize;
          if (patch.fontWeight) nextStyle.fontWeight = patch.fontWeight;
          if (patch.textAlign) nextStyle.textAlign = patch.textAlign;
          return {
            ...el,
            text: patch.text !== undefined ? patch.text : el.text,
            items: Array.isArray(patch.items) ? patch.items : el.items,
            style: nextStyle,
          };
        }),
      };
    });
    // Sync slide title if title element changed
    const targetSlide = next.slides.find((s) => s.id === ops.slideId);
    const titleEl = targetSlide?.elements?.find((e) => e.role === 'title');
    if (targetSlide && titleEl?.text) targetSlide.title = titleEl.text;
    return { presentation: next, activeSlideId: ops.slideId };
  }

  if (actionType === 'update_slide' && ops.slideId && ops.slide) {
    next.slides = next.slides.map((s) => (s.id === ops.slideId ? ops.slide : s));
    return { presentation: next, activeSlideId: ops.slideId };
  }

  if (actionType === 'add_slide' && ops.slide) {
    const idx = next.slides.findIndex((s) => s.id === ops.insertAfterSlideId);
    if (idx >= 0) {
      next.slides.splice(idx + 1, 0, ops.slide);
    } else {
      next.slides.push(ops.slide);
    }
    return { presentation: next, activeSlideId: ops.slide.id };
  }

  if (actionType === 'change_theme' && ops.theme) {
    next.theme = ops.theme;
    next.config = { ...(next.config || {}), theme: ops.theme.id };
    next.slides = next.slides.map((s) => applyThemeToSlide(s, ops.theme));
    return { presentation: next, activeSlideId: null };
  }

  if (actionType === 'update_speaker_notes' && Array.isArray(ops.notes)) {
    const map = new Map(ops.notes.map((n) => [n.slideId, n.speakerNotes]));
    next.slides = next.slides.map((s) =>
      map.has(s.id) ? { ...s, speakerNotes: map.get(s.id) } : s
    );
    return { presentation: next, activeSlideId: null };
  }

  if (actionType === 'update_multiple_slides' && Array.isArray(ops.slides)) {
    const map = new Map(ops.slides.map((u) => [u.slideId, u.slide]));
    next.slides = next.slides.map((s) => (map.has(s.id) ? map.get(s.id) : s));
    return { presentation: next, activeSlideId: null };
  }

  return { presentation: next, activeSlideId: null };
}

/**
 * Create a ready-to-edit multi-slide starter presentation from a Home template
 * so users can self-edit immediately like a traditional presentation studio
 * AND use Ask AXIS at any time.
 */
export function createStarterDeckFromTemplate(tpl, theme, aspectRatio = '16:9') {
  const dims = aspectRatio === '4:3' ? { width: 960, height: 720 } : { width: 960, height: 540 };
  const s1 = createNewSlide('title', theme, dims);
  s1.title = tpl.name;
  s1.elements = s1.elements.map((el) => {
    if (el.role === 'title') return { ...el, text: tpl.name };
    if (el.role === 'subtitle') return { ...el, text: tpl.description };
    return el;
  });

  const s2 = createNewSlide('title_content', theme, dims);
  s2.title = 'Overview & Objectives';
  s2.elements = s2.elements.map((el) => {
    if (el.role === 'title') return { ...el, text: 'Overview & Objectives' };
    if (el.type === 'bullets') {
      return {
        ...el,
        items: [
          'Define the primary goal and scope of this presentation',
          'Highlight the key context, challenges, or opportunities',
          'Outline what your audience should take away',
        ],
      };
    }
    return el;
  });

  const s3 = createNewSlide('two_column', theme, dims);
  s3.title = 'Key Highlights & Comparison';
  s3.elements = s3.elements.map((el) =>
    el.role === 'title' ? { ...el, text: 'Key Highlights & Comparison' } : el
  );

  const s4 = createNewSlide(tpl.id === 'technical_brief' ? 'table' : 'chart', theme, dims);
  s4.title = tpl.id === 'technical_brief' ? 'Architecture & Component Matrix' : 'Key Metrics & Visual Data';
  s4.elements = s4.elements.map((el) =>
    el.role === 'title' ? { ...el, text: s4.title } : el
  );

  const s5 = createNewSlide('title_content', theme, dims);
  s5.title = 'Conclusions & Next Steps';
  s5.elements = s5.elements.map((el) => {
    if (el.role === 'title') return { ...el, text: 'Conclusions & Next Steps' };
    if (el.type === 'bullets') {
      return {
        ...el,
        items: [
          'Summarize the main findings or decision points',
          'Assign owners and immediate action items',
          'Open for Q&A or refine further with Ask AXIS',
        ],
      };
    }
    return el;
  });

  const now = Date.now() / 1000;
  return {
    id: '',
    title: tpl.name,
    description: tpl.description,
    aspectRatio,
    dimensions: dims,
    theme,
    config: {
      slideCount: '5',
      presentationType: tpl.type || 'Business',
      targetAudience: 'General audience',
      language: 'English',
      detailLevel: 'Balanced',
      aspectRatio,
      theme: theme.id,
      includeCharts: true,
      includeSpeakerNotes: true,
      includeVisualSuggestions: true,
      templateId: tpl.id,
    },
    slides: [s1, s2, s3, s4, s5],
    sourceFiles: [],
    aiHistory: [],
    createdAt: now,
    updatedAt: now,
  };
}
