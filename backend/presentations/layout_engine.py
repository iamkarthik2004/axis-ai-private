"""Controlled deterministic slide layout engine and presentation validator."""
from __future__ import annotations

import math
import re
import time
import uuid
from typing import Any

from .schemas import (
    ChartData,
    ChartSeries,
    Dimensions,
    ElementStyle,
    GeneratedSlideContent,
    ImageData,
    PresentationConfig,
    PresentationModel,
    Slide,
    SlideElement,
    TableData,
    ThemeConfig,
)
from .themes import get_dimensions, get_theme

SAFE_DATA_IMAGE_RE = re.compile(r'^data:image/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$')
HTML_TAG_RE = re.compile(r'<\s*script[^>]*>.*?<\s*/\s*script\s*>', re.IGNORECASE | re.DOTALL)


def _new_id(prefix: str) -> str:
    return f'{prefix}_{uuid.uuid4().hex[:10]}'


def sanitize_text(value: Any, max_len: int = 8000) -> str:
    if value is None:
        return ''
    text = str(value)
    text = HTML_TAG_RE.sub('', text)
    text = text.replace('\x00', '').strip()
    if len(text) > max_len:
        text = text[:max_len]
    return text


def sanitize_hex_color(color: str | None, fallback: str) -> str:
    if not color or not isinstance(color, str):
        return fallback
    val = color.strip()
    if val.lower() == 'transparent':
        return 'transparent'
    if re.fullmatch(r'#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3}|#[0-9a-fA-F]{8}', val):
        return val
    return fallback


def sanitize_chart(spec: Any, theme: dict[str, Any]) -> ChartData | None:
    if not spec:
        return None
    if isinstance(spec, ChartData):
        categories = [sanitize_text(c, 80) for c in spec.categories if sanitize_text(c, 80)]
        series_list: list[ChartSeries] = []
        for s in spec.series:
            vals = [float(v) for v in s.values if isinstance(v, (int, float)) and math.isfinite(float(v))]
            if vals:
                series_list.append(ChartSeries(name=sanitize_text(s.name, 60) or 'Series', values=vals[:len(categories) or len(vals)]))
        if not categories or not series_list:
            return None
        min_len = min(len(categories), min(len(s.values) for s in series_list))
        if min_len < 2:
            return None
        categories = categories[:min_len]
        for s in series_list:
            s.values = s.values[:min_len]
        return ChartData(
            chartType=spec.chartType if spec.chartType in ('bar', 'line', 'pie') else 'bar',
            title=sanitize_text(spec.title, 120),
            categories=categories,
            series=series_list,
            showLegend=bool(spec.showLegend),
            unit=sanitize_text(spec.unit, 24),
        )

    # GeneratedChartSpec or dict
    data = spec.model_dump() if hasattr(spec, 'model_dump') else dict(spec)
    categories = [sanitize_text(c, 80) for c in (data.get('categories') or []) if sanitize_text(c, 80)]
    raw_vals = data.get('values') or []
    vals = [round(float(v), 2) for v in raw_vals if isinstance(v, (int, float)) and math.isfinite(float(v))]
    if len(categories) < 2 or len(vals) < 2:
        return None
    n = min(len(categories), len(vals), 10)
    categories = categories[:n]
    series_list = [ChartSeries(name=sanitize_text(data.get('seriesName'), 60) or 'Series 1', values=vals[:n])]

    sec_vals_raw = data.get('secondaryValues') or []
    sec_vals = [round(float(v), 2) for v in sec_vals_raw if isinstance(v, (int, float)) and math.isfinite(float(v))]
    chart_type = data.get('chartType', 'bar')
    if chart_type != 'pie' and len(sec_vals) >= n:
        series_list.append(
            ChartSeries(
                name=sanitize_text(data.get('secondarySeriesName'), 60) or 'Series 2',
                values=sec_vals[:n],
            )
        )
    if chart_type == 'pie':
        # Pie charts require non-negative values with a positive total
        if any(v < 0 for v in series_list[0].values) or sum(series_list[0].values) <= 0:
            chart_type = 'bar'
    return ChartData(
        chartType=chart_type if chart_type in ('bar', 'line', 'pie') else 'bar',
        title=sanitize_text(data.get('title'), 120),
        categories=categories,
        series=series_list,
        showLegend=len(series_list) > 1 or chart_type == 'pie',
        unit=sanitize_text(data.get('unit'), 24),
    )


def sanitize_table(spec: Any, theme: dict[str, Any]) -> TableData | None:
    if not spec:
        return None
    data = spec.model_dump() if hasattr(spec, 'model_dump') else dict(spec)
    headers = [sanitize_text(h, 80) for h in (data.get('headers') or [])[:6]]
    if not headers:
        return None
    col_count = len(headers)
    rows: list[list[str]] = []
    for r in (data.get('rows') or [])[:8]:
        if not isinstance(r, list):
            continue
        cleaned = [sanitize_text(cell, 140) for cell in r[:col_count]]
        while len(cleaned) < col_count:
            cleaned.append('')
        rows.append(cleaned)
    if not rows:
        return None
    return TableData(
        headers=headers,
        rows=rows,
        headerBg=theme['primary'],
        headerColor='#FFFFFF' if theme['id'] not in ('technology', 'dark_professional') else '#0F172A',
        striped=True,
    )


def _header_elements(
    title: str,
    subtitle: str,
    theme: dict[str, Any],
    w: int,
    h: int,
    slide_index: int,
) -> list[SlideElement]:
    elements: list[SlideElement] = []
    # Top subtle accent bar
    elements.append(
        SlideElement(
            id=_new_id('el'),
            type='shape',
            role='accent',
            shapeType='rectangle',
            x=48,
            y=30,
            width=46,
            height=4,
            zIndex=1,
            style=ElementStyle(backgroundColor=theme['accent'], borderRadius=2, padding=0),
        )
    )
    # Slide title
    elements.append(
        SlideElement(
            id=_new_id('el'),
            type='text',
            role='title',
            x=48,
            y=40,
            width=w - 96,
            height=48,
            zIndex=2,
            text=sanitize_text(title, 180) or f'Slide {slide_index + 1}',
            style=ElementStyle(
                fontFamily=theme['headingFont'],
                fontSize=28,
                fontWeight='bold',
                color=theme['text'],
                textAlign='left',
                lineHeight=1.2,
                padding=2,
            ),
        )
    )
    if subtitle:
        elements.append(
            SlideElement(
                id=_new_id('el'),
                type='text',
                role='subtitle',
                x=48,
                y=88,
                width=w - 96,
                height=28,
                zIndex=2,
                text=sanitize_text(subtitle, 220),
                style=ElementStyle(
                    fontFamily=theme['bodyFont'],
                    fontSize=14,
                    fontWeight='normal',
                    color=theme['mutedText'],
                    textAlign='left',
                    lineHeight=1.3,
                    padding=2,
                ),
            )
        )
    return elements


def build_slide_from_content(
    content: GeneratedSlideContent,
    theme: dict[str, Any],
    aspect_ratio: str = '16:9',
    slide_index: int = 0,
    slide_id: str | None = None,
) -> Slide:
    dims = get_dimensions(aspect_ratio)
    w, h = dims['width'], dims['height']
    layout = content.layout
    title = sanitize_text(content.title, 180) or f'Slide {slide_index + 1}'
    subtitle = sanitize_text(content.subtitle, 260)
    body = sanitize_text(content.bodyText, 2200)
    bullets = [sanitize_text(b, 280) for b in (content.bullets or []) if sanitize_text(b, 280)][:7]
    notes = sanitize_text(content.speakerNotes, 3000)
    refs = [sanitize_text(r, 200) for r in (content.sourceReferences or []) if sanitize_text(r, 200)][:5]
    elements: list[SlideElement] = []

    content_top = 126 if subtitle else 104
    content_h = h - content_top - 42

    if layout == 'title':
        # Left vertical accent rail
        elements.append(
            SlideElement(
                id=_new_id('el'),
                type='shape',
                role='accent',
                shapeType='rectangle',
                x=0,
                y=0,
                width=14,
                height=h,
                zIndex=1,
                style=ElementStyle(backgroundColor=theme['primary'], padding=0),
            )
        )
        # Decorative card band on right
        elements.append(
            SlideElement(
                id=_new_id('el'),
                type='shape',
                role='decoration',
                shapeType='roundedRect',
                x=68,
                y=int(h * 0.25),
                width=58,
                height=5,
                zIndex=2,
                style=ElementStyle(backgroundColor=theme['accent'], borderRadius=3, padding=0),
            )
        )
        elements.append(
            SlideElement(
                id=_new_id('el'),
                type='text',
                role='title',
                x=68,
                y=int(h * 0.29),
                width=w - 136,
                height=124,
                zIndex=3,
                text=title,
                style=ElementStyle(
                    fontFamily=theme['headingFont'],
                    fontSize=42,
                    fontWeight='bold',
                    color=theme['text'],
                    textAlign='left',
                    lineHeight=1.15,
                    padding=4,
                ),
            )
        )
        sub_text = subtitle or body or 'Prepared with AXIS AI Presentation Studio'
        elements.append(
            SlideElement(
                id=_new_id('el'),
                type='text',
                role='subtitle',
                x=68,
                y=int(h * 0.29) + 132,
                width=w - 180,
                height=72,
                zIndex=3,
                text=sub_text,
                style=ElementStyle(
                    fontFamily=theme['bodyFont'],
                    fontSize=19,
                    fontWeight='normal',
                    color=theme['mutedText'],
                    textAlign='left',
                    lineHeight=1.45,
                    padding=4,
                ),
            )
        )
        if bullets:
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='text',
                    role='footer',
                    x=68,
                    y=h - 74,
                    width=w - 136,
                    height=34,
                    zIndex=3,
                    text='  ·  '.join(bullets[:3]),
                    style=ElementStyle(
                        fontFamily=theme['bodyFont'],
                        fontSize=13,
                        fontWeight='500',
                        color=theme['secondary'],
                        textAlign='left',
                        padding=4,
                    ),
                )
            )

    elif layout == 'thank_you':
        elements.append(
            SlideElement(
                id=_new_id('el'),
                type='shape',
                role='accent',
                shapeType='roundedRect',
                x=int(w / 2) - 36,
                y=int(h * 0.31),
                width=72,
                height=5,
                zIndex=1,
                style=ElementStyle(backgroundColor=theme['accent'], borderRadius=3, padding=0),
            )
        )
        elements.append(
            SlideElement(
                id=_new_id('el'),
                type='text',
                role='title',
                x=80,
                y=int(h * 0.36),
                width=w - 160,
                height=86,
                zIndex=2,
                text=title or 'Thank You',
                style=ElementStyle(
                    fontFamily=theme['headingFont'],
                    fontSize=44,
                    fontWeight='bold',
                    color=theme['text'],
                    textAlign='center',
                    lineHeight=1.15,
                    padding=4,
                ),
            )
        )
        closing_sub = subtitle or body or (' · '.join(bullets[:2]) if bullets else 'Questions & Discussion')
        elements.append(
            SlideElement(
                id=_new_id('el'),
                type='text',
                role='subtitle',
                x=140,
                y=int(h * 0.36) + 92,
                width=w - 280,
                height=68,
                zIndex=2,
                text=closing_sub,
                style=ElementStyle(
                    fontFamily=theme['bodyFont'],
                    fontSize=18,
                    color=theme['mutedText'],
                    textAlign='center',
                    lineHeight=1.45,
                    padding=4,
                ),
            )
        )

    elif layout in ('two_column', 'comparison'):
        elements.extend(_header_elements(title, subtitle, theme, w, h, slide_index))
        col_w = int((w - 96 - 24) / 2)
        left_x = 48
        right_x = 48 + col_w + 24

        left_col = content.leftColumn
        right_col = content.rightColumn
        left_heading = sanitize_text(left_col.heading, 100) if left_col else ('Key Points' if layout == 'two_column' else 'Option A')
        right_heading = sanitize_text(right_col.heading, 100) if right_col else ('Details & Impact' if layout == 'two_column' else 'Option B')
        mid = max(1, len(bullets) // 2)
        left_items = [sanitize_text(b, 260) for b in (left_col.bullets if left_col and left_col.bullets else bullets[:mid]) if sanitize_text(b, 260)]
        right_items = [sanitize_text(b, 260) for b in (right_col.bullets if right_col and right_col.bullets else bullets[mid:]) if sanitize_text(b, 260)]
        left_body = sanitize_text(left_col.body, 900) if left_col else ''
        right_body = sanitize_text(right_col.body, 900) if right_col else ''

        for idx, (cx, heading, items, col_body) in enumerate([
            (left_x, left_heading, left_items, left_body),
            (right_x, right_heading, right_items, right_body),
        ]):
            # Column card background
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='shape',
                    role='card',
                    shapeType='roundedRect',
                    x=cx,
                    y=content_top,
                    width=col_w,
                    height=content_h,
                    zIndex=1,
                    style=ElementStyle(
                        backgroundColor=theme['surface'],
                        borderColor=theme['primary'] if (layout == 'comparison' and idx == 1) else theme['border'],
                        borderWidth=1.5 if (layout == 'comparison' and idx == 1) else 1,
                        borderRadius=10,
                        padding=0,
                    ),
                )
            )
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='text',
                    role='column_title',
                    x=cx + 18,
                    y=content_top + 16,
                    width=col_w - 36,
                    height=34,
                    zIndex=2,
                    text=heading,
                    style=ElementStyle(
                        fontFamily=theme['headingFont'],
                        fontSize=18,
                        fontWeight='bold',
                        color=theme['primary'],
                        padding=2,
                    ),
                )
            )
            if items:
                elements.append(
                    SlideElement(
                        id=_new_id('el'),
                        type='bullets',
                        role='bullets',
                        x=cx + 18,
                        y=content_top + 56,
                        width=col_w - 36,
                        height=content_h - 72,
                        zIndex=2,
                        items=items[:6],
                        style=ElementStyle(
                            fontFamily=theme['bodyFont'],
                            fontSize=15,
                            color=theme['text'],
                            lineHeight=1.5,
                            padding=4,
                        ),
                    )
                )
            else:
                elements.append(
                    SlideElement(
                        id=_new_id('el'),
                        type='text',
                        role='body',
                        x=cx + 18,
                        y=content_top + 56,
                        width=col_w - 36,
                        height=content_h - 72,
                        zIndex=2,
                        text=col_body or body or 'Add supporting details here.',
                        style=ElementStyle(
                            fontFamily=theme['bodyFont'],
                            fontSize=15,
                            color=theme['text'],
                            lineHeight=1.55,
                            padding=4,
                        ),
                    )
                )

    elif layout == 'chart':
        elements.extend(_header_elements(title, subtitle, theme, w, h, slide_index))
        chart_data = sanitize_chart(content.chart, theme)
        has_side_notes = bool(bullets or body)
        chart_w = int((w - 96) * 0.62) if has_side_notes else (w - 96)
        if chart_data:
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='chart',
                    role='chart',
                    x=48,
                    y=content_top,
                    width=chart_w,
                    height=content_h,
                    zIndex=2,
                    chart=chart_data,
                    style=ElementStyle(
                        fontFamily=theme['bodyFont'],
                        fontSize=13,
                        color=theme['text'],
                        backgroundColor=theme['surface'],
                        borderColor=theme['border'],
                        borderWidth=1,
                        borderRadius=10,
                        padding=14,
                    ),
                )
            )
        else:
            # Fallback clean content box if no validated numeric data was provided
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='text',
                    role='body',
                    x=48,
                    y=content_top,
                    width=chart_w,
                    height=content_h,
                    zIndex=2,
                    text=body or 'Add verified numerical data in the Properties panel to render a chart.',
                    style=ElementStyle(
                        fontFamily=theme['bodyFont'],
                        fontSize=15,
                        color=theme['mutedText'],
                        backgroundColor=theme['surface'],
                        borderColor=theme['border'],
                        borderWidth=1,
                        borderRadius=10,
                        padding=18,
                    ),
                )
            )

        if has_side_notes:
            side_x = 48 + chart_w + 20
            side_w = w - 48 - side_x
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='shape',
                    role='card',
                    shapeType='roundedRect',
                    x=side_x,
                    y=content_top,
                    width=side_w,
                    height=content_h,
                    zIndex=1,
                    style=ElementStyle(
                        backgroundColor=theme['surface'],
                        borderColor=theme['border'],
                        borderWidth=1,
                        borderRadius=10,
                        padding=0,
                    ),
                )
            )
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='text',
                    role='column_title',
                    x=side_x + 16,
                    y=content_top + 16,
                    width=side_w - 32,
                    height=30,
                    zIndex=2,
                    text='Key Insights',
                    style=ElementStyle(
                        fontFamily=theme['headingFont'],
                        fontSize=16,
                        fontWeight='bold',
                        color=theme['primary'],
                        padding=2,
                    ),
                )
            )
            if bullets:
                elements.append(
                    SlideElement(
                        id=_new_id('el'),
                        type='bullets',
                        role='bullets',
                        x=side_x + 16,
                        y=content_top + 52,
                        width=side_w - 32,
                        height=content_h - 68,
                        zIndex=2,
                        items=bullets[:5],
                        style=ElementStyle(
                            fontFamily=theme['bodyFont'],
                            fontSize=14,
                            color=theme['text'],
                            lineHeight=1.5,
                            padding=4,
                        ),
                    )
                )
            else:
                elements.append(
                    SlideElement(
                        id=_new_id('el'),
                        type='text',
                        role='body',
                        x=side_x + 16,
                        y=content_top + 52,
                        width=side_w - 32,
                        height=content_h - 68,
                        zIndex=2,
                        text=body,
                        style=ElementStyle(
                            fontFamily=theme['bodyFont'],
                            fontSize=14,
                            color=theme['text'],
                            lineHeight=1.55,
                            padding=4,
                        ),
                    )
                )

    elif layout == 'table':
        elements.extend(_header_elements(title, subtitle, theme, w, h, slide_index))
        table_data = sanitize_table(content.table, theme)
        table_h = content_h - (76 if (body or bullets) else 0)
        if table_data:
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='table',
                    role='table',
                    x=48,
                    y=content_top,
                    width=w - 96,
                    height=max(200, table_h),
                    zIndex=2,
                    table=table_data,
                    style=ElementStyle(
                        fontFamily=theme['bodyFont'],
                        fontSize=13,
                        color=theme['text'],
                        backgroundColor=theme['surface'],
                        borderColor=theme['border'],
                        borderWidth=1,
                        borderRadius=8,
                        padding=0,
                    ),
                )
            )
        summary_text = body or (' · '.join(bullets[:3]) if bullets else '')
        if summary_text:
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='text',
                    role='body',
                    x=48,
                    y=content_top + max(200, table_h) + 14,
                    width=w - 96,
                    height=58,
                    zIndex=2,
                    text=summary_text,
                    style=ElementStyle(
                        fontFamily=theme['bodyFont'],
                        fontSize=13.5,
                        color=theme['mutedText'],
                        lineHeight=1.45,
                        padding=4,
                    ),
                )
            )

    elif layout == 'image_text':
        elements.extend(_header_elements(title, subtitle, theme, w, h, slide_index))
        left_w = int((w - 96 - 24) * 0.54)
        right_w = (w - 96 - 24) - left_w
        if bullets:
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='bullets',
                    role='bullets',
                    x=48,
                    y=content_top + 4,
                    width=left_w,
                    height=content_h - 8,
                    zIndex=2,
                    items=bullets[:6],
                    style=ElementStyle(
                        fontFamily=theme['bodyFont'],
                        fontSize=16,
                        color=theme['text'],
                        lineHeight=1.55,
                        padding=6,
                    ),
                )
            )
        else:
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='text',
                    role='body',
                    x=48,
                    y=content_top + 4,
                    width=left_w,
                    height=content_h - 8,
                    zIndex=2,
                    text=body or 'Describe the core narrative for this slide.',
                    style=ElementStyle(
                        fontFamily=theme['bodyFont'],
                        fontSize=16,
                        color=theme['text'],
                        lineHeight=1.6,
                        padding=6,
                    ),
                )
            )
        visual_prompt = sanitize_text(content.visualSuggestion, 320) or f'Suggested visual illustrating: {title}'
        visual_caption = sanitize_text(content.visualCaption, 140) or 'Visual suggestion — upload an image to replace'
        elements.append(
            SlideElement(
                id=_new_id('el'),
                type='image',
                role='image',
                x=48 + left_w + 24,
                y=content_top,
                width=right_w,
                height=content_h,
                zIndex=2,
                image=ImageData(
                    src='',
                    alt=title,
                    caption=visual_caption,
                    visualPrompt=visual_prompt,
                    isPlaceholder=True,
                    fit='cover',
                ),
                style=ElementStyle(
                    fontFamily=theme['bodyFont'],
                    fontSize=13,
                    color=theme['mutedText'],
                    backgroundColor=theme['surface'],
                    borderColor=theme['border'],
                    borderWidth=1.5,
                    borderRadius=10,
                    padding=16,
                ),
            )
        )

    elif layout == 'statistics':
        elements.extend(_header_elements(title, subtitle, theme, w, h, slide_index))
        metrics = list(content.metrics or [])[:4]
        if not metrics and bullets:
            for idx, b in enumerate(bullets[:3]):
                parts = b.split(':', 1)
                metrics.append(
                    type('M', (), {
                        'value': parts[0].strip()[:24] if len(parts) > 1 else f'0{idx + 1}',
                        'label': parts[1].strip()[:80] if len(parts) > 1 else b[:80],
                        'detail': '',
                    })()
                )
        count = max(1, min(len(metrics), 4))
        gap = 18
        card_w = int((w - 96 - gap * (count - 1)) / count)
        card_h = min(210, content_h - (88 if body else 24))
        for idx, m in enumerate(metrics[:count]):
            cx = 48 + idx * (card_w + gap)
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='shape',
                    role='card',
                    shapeType='roundedRect',
                    x=cx,
                    y=content_top + 8,
                    width=card_w,
                    height=card_h,
                    zIndex=1,
                    style=ElementStyle(
                        backgroundColor=theme['surface'],
                        borderColor=theme['border'],
                        borderWidth=1,
                        borderRadius=10,
                        padding=0,
                    ),
                )
            )
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='text',
                    role='metric',
                    x=cx + 16,
                    y=content_top + 28,
                    width=card_w - 32,
                    height=58,
                    zIndex=2,
                    text=sanitize_text(m.value, 32),
                    style=ElementStyle(
                        fontFamily=theme['headingFont'],
                        fontSize=34,
                        fontWeight='bold',
                        color=theme['primary'],
                        textAlign='left',
                        lineHeight=1.1,
                        padding=2,
                    ),
                )
            )
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='text',
                    role='body',
                    x=cx + 16,
                    y=content_top + 92,
                    width=card_w - 32,
                    height=card_h - 104,
                    zIndex=2,
                    text=(sanitize_text(m.label, 90) + ('\n' + sanitize_text(m.detail, 140) if getattr(m, 'detail', '') else '')).strip(),
                    style=ElementStyle(
                        fontFamily=theme['bodyFont'],
                        fontSize=14,
                        color=theme['text'],
                        lineHeight=1.45,
                        padding=2,
                    ),
                )
            )
        if body:
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='text',
                    role='body',
                    x=48,
                    y=content_top + card_h + 26,
                    width=w - 96,
                    height=max(56, content_h - card_h - 30),
                    zIndex=2,
                    text=body,
                    style=ElementStyle(
                        fontFamily=theme['bodyFont'],
                        fontSize=14.5,
                        color=theme['mutedText'],
                        lineHeight=1.5,
                        padding=4,
                    ),
                )
            )

    elif layout == 'timeline':
        elements.extend(_header_elements(title, subtitle, theme, w, h, slide_index))
        steps = list(content.timelineSteps or [])[:5]
        if not steps and bullets:
            for idx, b in enumerate(bullets[:4]):
                steps.append(type('S', (), {'step': f'Phase {idx + 1}', 'heading': b[:50], 'detail': b})())
        count = max(1, min(len(steps), 5))
        gap = 14
        card_w = int((w - 96 - gap * (count - 1)) / count)
        line_y = content_top + 38
        # Horizontal connecting line
        elements.append(
            SlideElement(
                id=_new_id('el'),
                type='shape',
                role='accent',
                shapeType='line',
                x=48 + int(card_w / 2),
                y=line_y,
                width=max(40, w - 96 - card_w),
                height=3,
                zIndex=1,
                style=ElementStyle(backgroundColor=theme['accent'], padding=0),
            )
        )
        for idx, st in enumerate(steps[:count]):
            cx = 48 + idx * (card_w + gap)
            # Step badge
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='text',
                    role='badge',
                    x=cx,
                    y=content_top + 16,
                    width=min(110, card_w),
                    height=30,
                    zIndex=3,
                    text=sanitize_text(st.step, 28) or f'Step {idx + 1}',
                    style=ElementStyle(
                        fontFamily=theme['bodyFont'],
                        fontSize=12,
                        fontWeight='bold',
                        color='#FFFFFF' if theme['id'] not in ('technology', 'dark_professional') else '#0F172A',
                        backgroundColor=theme['primary'],
                        textAlign='center',
                        borderRadius=14,
                        padding=5,
                    ),
                )
            )
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='shape',
                    role='card',
                    shapeType='roundedRect',
                    x=cx,
                    y=content_top + 62,
                    width=card_w,
                    height=content_h - 66,
                    zIndex=1,
                    style=ElementStyle(
                        backgroundColor=theme['surface'],
                        borderColor=theme['border'],
                        borderWidth=1,
                        borderRadius=10,
                        padding=0,
                    ),
                )
            )
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='text',
                    role='column_title',
                    x=cx + 12,
                    y=content_top + 74,
                    width=card_w - 24,
                    height=44,
                    zIndex=2,
                    text=sanitize_text(st.heading, 80),
                    style=ElementStyle(
                        fontFamily=theme['headingFont'],
                        fontSize=15,
                        fontWeight='bold',
                        color=theme['text'],
                        lineHeight=1.25,
                        padding=2,
                    ),
                )
            )
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='text',
                    role='body',
                    x=cx + 12,
                    y=content_top + 124,
                    width=card_w - 24,
                    height=max(60, content_h - 140),
                    zIndex=2,
                    text=sanitize_text(st.detail, 260),
                    style=ElementStyle(
                        fontFamily=theme['bodyFont'],
                        fontSize=13,
                        color=theme['mutedText'],
                        lineHeight=1.45,
                        padding=2,
                    ),
                )
            )

    elif layout == 'conclusion':
        elements.extend(_header_elements(title, subtitle, theme, w, h, slide_index))
        elements.append(
            SlideElement(
                id=_new_id('el'),
                type='shape',
                role='card',
                shapeType='roundedRect',
                x=48,
                y=content_top,
                width=w - 96,
                height=content_h,
                zIndex=1,
                style=ElementStyle(
                    backgroundColor=theme['surface'],
                    borderColor=theme['primary'],
                    borderWidth=1.5,
                    borderRadius=12,
                    padding=0,
                ),
            )
        )
        if bullets:
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='bullets',
                    role='bullets',
                    x=72,
                    y=content_top + 22,
                    width=w - 144,
                    height=content_h - 44,
                    zIndex=2,
                    items=bullets[:6],
                    style=ElementStyle(
                        fontFamily=theme['bodyFont'],
                        fontSize=17,
                        color=theme['text'],
                        lineHeight=1.6,
                        padding=4,
                    ),
                )
            )
        else:
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='text',
                    role='body',
                    x=72,
                    y=content_top + 24,
                    width=w - 144,
                    height=content_h - 48,
                    zIndex=2,
                    text=body or 'Summarize the core conclusions and recommended next steps.',
                    style=ElementStyle(
                        fontFamily=theme['bodyFont'],
                        fontSize=17,
                        color=theme['text'],
                        lineHeight=1.6,
                        padding=4,
                    ),
                )
            )

    elif layout == 'blank':
        pass

    else:
        # title_content (default)
        elements.extend(_header_elements(title, subtitle, theme, w, h, slide_index))
        has_visual = bool(content.visualSuggestion)
        main_w = int((w - 96 - 24) * 0.62) if has_visual else (w - 96)

        if body and bullets:
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='text',
                    role='body',
                    x=48,
                    y=content_top,
                    width=main_w,
                    height=78,
                    zIndex=2,
                    text=body,
                    style=ElementStyle(
                        fontFamily=theme['bodyFont'],
                        fontSize=15.5,
                        color=theme['text'],
                        lineHeight=1.5,
                        padding=4,
                    ),
                )
            )
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='bullets',
                    role='bullets',
                    x=48,
                    y=content_top + 86,
                    width=main_w,
                    height=content_h - 90,
                    zIndex=2,
                    items=bullets[:6],
                    style=ElementStyle(
                        fontFamily=theme['bodyFont'],
                        fontSize=15.5,
                        color=theme['text'],
                        lineHeight=1.55,
                        padding=4,
                    ),
                )
            )
        elif bullets:
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='bullets',
                    role='bullets',
                    x=48,
                    y=content_top + 4,
                    width=main_w,
                    height=content_h - 8,
                    zIndex=2,
                    items=bullets[:7],
                    style=ElementStyle(
                        fontFamily=theme['bodyFont'],
                        fontSize=16.5,
                        color=theme['text'],
                        lineHeight=1.6,
                        padding=4,
                    ),
                )
            )
        else:
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='text',
                    role='body',
                    x=48,
                    y=content_top + 4,
                    width=main_w,
                    height=content_h - 8,
                    zIndex=2,
                    text=body or 'Click to add content.',
                    style=ElementStyle(
                        fontFamily=theme['bodyFont'],
                        fontSize=16.5,
                        color=theme['text'],
                        lineHeight=1.6,
                        padding=4,
                    ),
                )
            )

        if has_visual:
            vis_x = 48 + main_w + 24
            vis_w = w - 48 - vis_x
            elements.append(
                SlideElement(
                    id=_new_id('el'),
                    type='image',
                    role='image',
                    x=vis_x,
                    y=content_top,
                    width=vis_w,
                    height=content_h,
                    zIndex=2,
                    image=ImageData(
                        src='',
                        alt=title,
                        caption=sanitize_text(content.visualCaption, 140) or 'Visual suggestion',
                        visualPrompt=sanitize_text(content.visualSuggestion, 320),
                        isPlaceholder=True,
                        fit='cover',
                    ),
                    style=ElementStyle(
                        fontFamily=theme['bodyFont'],
                        fontSize=12.5,
                        color=theme['mutedText'],
                        backgroundColor=theme['surface'],
                        borderColor=theme['border'],
                        borderWidth=1.5,
                        borderRadius=10,
                        padding=14,
                    ),
                )
            )

    # Source references footer if available
    if refs and layout not in ('title', 'thank_you', 'blank'):
        elements.append(
            SlideElement(
                id=_new_id('el'),
                type='text',
                role='footer',
                x=48,
                y=h - 32,
                width=w - 96,
                height=22,
                zIndex=4,
                text='Sources: ' + ' · '.join(refs),
                style=ElementStyle(
                    fontFamily=theme['bodyFont'],
                    fontSize=10.5,
                    color=theme['mutedText'],
                    textAlign='left',
                    padding=2,
                ),
            )
        )

    return Slide(
        id=slide_id or _new_id('slide'),
        layout=layout,
        title=title,
        subtitle=subtitle,
        backgroundColor=theme['background'],
        speakerNotes=notes,
        sourceReferences=refs,
        elements=elements,
    )


def build_blank_presentation(
    title: str = 'Untitled Presentation',
    aspect_ratio: str = '16:9',
    theme_id: str = 'normal',
    custom_background: str = '',
) -> PresentationModel:
    theme_dict = get_theme(theme_id, custom_background=custom_background)
    dims = get_dimensions(aspect_ratio)
    now = time.time()
    title_slide = build_slide_from_content(
        GeneratedSlideContent(
            layout='title',
            title=sanitize_text(title, 160) or 'Untitled Presentation',
            subtitle='Click to edit subtitle or ask AXIS AI to build slides',
            speakerNotes='Welcome the audience and introduce the presentation topic.',
        ),
        theme=theme_dict,
        aspect_ratio=aspect_ratio,
        slide_index=0,
    )
    content_slide = build_slide_from_content(
        GeneratedSlideContent(
            layout='title_content',
            title='Agenda & Key Topics',
            bullets=[
                'Add your first key point here',
                'Outline the main objectives or findings',
                'Summarize next steps and recommendations',
            ],
            speakerNotes='Walk through the agenda for this presentation.',
        ),
        theme=theme_dict,
        aspect_ratio=aspect_ratio,
        slide_index=1,
    )
    return PresentationModel(
        id=uuid.uuid4().hex,
        title=sanitize_text(title, 160) or 'Untitled Presentation',
        description='',
        aspectRatio='4:3' if aspect_ratio == '4:3' else '16:9',
        dimensions=Dimensions(**dims),
        theme=ThemeConfig(**theme_dict),
        config=PresentationConfig(
            aspectRatio='4:3' if aspect_ratio == '4:3' else '16:9',
            theme=theme_dict['id'],
            customBackground=custom_background or '',
        ),
        slides=[title_slide, content_slide],
        createdAt=now,
        updatedAt=now,
    )


def validate_and_sanitize_presentation(raw: dict[str, Any]) -> PresentationModel:
    """Validate and sanitize a presentation payload, ensuring unique IDs, safe text, and safe image sources."""
    pres = PresentationModel.model_validate(raw)
    theme_dict = pres.theme.model_dump()
    dims = get_dimensions(pres.aspectRatio)
    pres.dimensions = Dimensions(**dims)
    pres.title = sanitize_text(pres.title, 180) or 'Untitled Presentation'
    pres.description = sanitize_text(pres.description, 1000)

    seen_slide_ids: set[str] = set()
    clean_slides: list[Slide] = []

    for slide in pres.slides:
        sid = slide.id if (slide.id and slide.id not in seen_slide_ids) else _new_id('slide')
        seen_slide_ids.add(sid)
        slide.id = sid
        slide.title = sanitize_text(slide.title, 180) or 'Untitled Slide'
        slide.subtitle = sanitize_text(slide.subtitle, 260)
        slide.backgroundColor = sanitize_hex_color(slide.backgroundColor, theme_dict['background'])
        slide.speakerNotes = sanitize_text(slide.speakerNotes, 5000)
        slide.sourceReferences = [sanitize_text(r, 200) for r in slide.sourceReferences if sanitize_text(r, 200)]

        seen_el_ids: set[str] = set()
        clean_elements: list[SlideElement] = []
        for el in slide.elements:
            eid = el.id if (el.id and el.id not in seen_el_ids) else _new_id('el')
            seen_el_ids.add(eid)
            el.id = eid
            el.width = max(20.0, min(float(dims['width']) * 1.5, float(el.width)))
            el.height = max(2.0, min(float(dims['height']) * 1.5, float(el.height)))
            el.opacity = max(0.05, min(1.0, float(el.opacity)))
            el.text = sanitize_text(el.text, 5000)
            el.items = [sanitize_text(item, 400) for item in el.items if sanitize_text(item, 400)]

            if el.type == 'image' and el.image:
                src = (el.image.src or '').strip()
                if src and not SAFE_DATA_IMAGE_RE.match(src):
                    # Block unverified external URLs or javascript: URIs
                    el.image.src = ''
                    el.image.isPlaceholder = True
                el.image.alt = sanitize_text(el.image.alt, 200)
                el.image.caption = sanitize_text(el.image.caption, 200)
                el.image.visualPrompt = sanitize_text(el.image.visualPrompt, 400)
            if el.type == 'chart' and el.chart:
                el.chart = sanitize_chart(el.chart, theme_dict)
                if el.chart is None:
                    continue
            if el.type == 'table' and el.table:
                cleaned_tbl = sanitize_table(el.table, theme_dict)
                if cleaned_tbl is None:
                    continue
                # Preserve custom table header styling if valid
                if el.table.headerBg:
                    cleaned_tbl.headerBg = sanitize_hex_color(el.table.headerBg, theme_dict['primary'])
                if el.table.headerColor:
                    cleaned_tbl.headerColor = sanitize_hex_color(el.table.headerColor, '#FFFFFF')
                cleaned_tbl.striped = el.table.striped
                el.table = cleaned_tbl

            clean_elements.append(el)

        slide.elements = clean_elements
        clean_slides.append(slide)

    if not clean_slides:
        clean_slides = build_blank_presentation(pres.title, pres.aspectRatio, pres.theme.id).slides

    pres.slides = clean_slides
    return pres
