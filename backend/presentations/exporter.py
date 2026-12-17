"""Real editable PowerPoint (.pptx) exporter powered by python-pptx.

Maps the single-source-of-truth AXIS Presentation coordinate system
(960x540 for 16:9, 960x720 for 4:3) accurately to native editable
PowerPoint slides, text boxes, bullet lists, shapes, charts, tables,
uploaded images, and speaker notes.
"""
from __future__ import annotations

import base64
import io
import re
from typing import Any

from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import XL_CHART_TYPE, XL_LEGEND_POSITION
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt

from .layout_engine import validate_and_sanitize_presentation

FONT_FALLBACKS = {
    'inter': 'Calibri',
    'system-ui': 'Calibri',
    'sans-serif': 'Arial',
    'serif': 'Georgia',
    'calibri': 'Calibri',
    'arial': 'Arial',
    'georgia': 'Georgia',
    'trebuchet ms': 'Trebuchet MS',
    'segoe ui': 'Calibri',
    'cambria': 'Cambria',
    'consolas': 'Consolas',
    'helvetica': 'Arial',
    'verdana': 'Verdana',
}


def _safe_font(name: str | None) -> str:
    if not name:
        return 'Calibri'
    primary = name.split(',')[0].strip().strip('"').strip("'").lower()
    return FONT_FALLBACKS.get(primary, name.split(',')[0].strip().strip('"').strip("'") or 'Calibri')


def _parse_rgb(color: str | None, fallback: str = '#1C2420') -> RGBColor:
    raw = (color or '').strip()
    if not raw or raw.lower() == 'transparent':
        raw = fallback
    raw = raw.lstrip('#')
    if len(raw) == 3:
        raw = ''.join(ch * 2 for ch in raw)
    if len(raw) >= 6 and re.fullmatch(r'[0-9a-fA-F]{6,8}', raw):
        return RGBColor(int(raw[0:2], 16), int(raw[2:4], 16), int(raw[4:6], 16))
    fb = fallback.lstrip('#')
    return RGBColor(int(fb[0:2], 16), int(fb[2:4], 16), int(fb[4:6], 16))


def _alignment(val: str | None) -> PP_ALIGN:
    if val == 'center':
        return PP_ALIGN.CENTER
    if val == 'right':
        return PP_ALIGN.RIGHT
    return PP_ALIGN.LEFT


def _is_bold(weight: str | int | None) -> bool:
    if isinstance(weight, int):
        return weight >= 600
    w = str(weight or '').lower()
    return w in ('bold', '600', '700', '800', '900')


def _decode_data_url_image(data_url: str) -> bytes | None:
    if not data_url or ';base64,' not in data_url:
        return None
    try:
        _, b64 = data_url.split(';base64,', 1)
        return base64.b64decode(b64)
    except Exception:
        return None


def export_presentation_to_pptx(raw_presentation: dict[str, Any]) -> io.BytesIO:
    pres_model = validate_and_sanitize_presentation(raw_presentation)
    prs = Presentation()

    if pres_model.aspectRatio == '4:3':
        slide_w_in, slide_h_in = 10.0, 7.5
        logical_w, logical_h = 960.0, 720.0
    else:
        slide_w_in, slide_h_in = 13.333, 7.5
        logical_w, logical_h = 960.0, 540.0

    prs.slide_width = Inches(slide_w_in)
    prs.slide_height = Inches(slide_h_in)
    blank_layout = prs.slide_layouts[6]

    def sx(px: float) -> Any:
        return Inches((px / logical_w) * slide_w_in)

    def sy(px: float) -> Any:
        return Inches((px / logical_h) * slide_h_in)

    # Logical px to PowerPoint pt scale factor (13.333in * 72pt/in = 960pt -> 1px ≈ 1.0pt on 16:9!)
    pt_scale = (slide_w_in * 72.0) / logical_w
    theme = pres_model.theme
    chart_palette = theme.chartColors or ['#234F39', '#4E8264', '#86AB8C', '#2F4858', '#95723C']

    for slide_data in pres_model.slides:
        slide = prs.slides.add_slide(blank_layout)

        # Slide background
        bg_fill = slide.background.fill
        bg_fill.solid()
        bg_fill.fore_color.rgb = _parse_rgb(slide_data.backgroundColor, theme.background)

        # Sort elements by zIndex so layering matches canvas
        ordered_elements = sorted(slide_data.elements, key=lambda e: e.zIndex)

        for el in ordered_elements:
            left = sx(el.x)
            top = sy(el.y)
            width = max(Inches(0.15), sx(el.width))
            height = max(Inches(0.04), sy(el.height))
            st = el.style

            if el.type == 'shape':
                shape_map = {
                    'rectangle': MSO_SHAPE.RECTANGLE,
                    'roundedRect': MSO_SHAPE.ROUNDED_RECTANGLE,
                    'circle': MSO_SHAPE.OVAL,
                    'arrow': MSO_SHAPE.RIGHT_ARROW,
                    'line': MSO_SHAPE.RECTANGLE,
                }
                mso_type = shape_map.get(el.shapeType, MSO_SHAPE.RECTANGLE)
                shp = slide.shapes.add_shape(mso_type, left, top, width, height)
                if el.rotation:
                    shp.rotation = float(el.rotation)
                if st.backgroundColor and st.backgroundColor.lower() != 'transparent':
                    shp.fill.solid()
                    shp.fill.fore_color.rgb = _parse_rgb(st.backgroundColor, theme.surface)
                else:
                    shp.fill.background()

                if st.borderWidth > 0 and st.borderColor and st.borderColor.lower() != 'transparent':
                    shp.line.color.rgb = _parse_rgb(st.borderColor, theme.border)
                    shp.line.width = Pt(max(0.5, st.borderWidth))
                else:
                    shp.line.fill.background()

                if el.text:
                    tf = shp.text_frame
                    tf.word_wrap = True
                    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
                    p = tf.paragraphs[0]
                    p.alignment = _alignment(st.textAlign)
                    run = p.add_run()
                    run.text = el.text
                    run.font.name = _safe_font(st.fontFamily)
                    run.font.size = Pt(max(8, st.fontSize * pt_scale))
                    run.font.bold = _is_bold(st.fontWeight)
                    run.font.color.rgb = _parse_rgb(st.color, theme.text)

            elif el.type == 'text':
                has_bg = bool(st.backgroundColor and st.backgroundColor.lower() != 'transparent')
                has_border = bool(st.borderWidth > 0 and st.borderColor and st.borderColor.lower() != 'transparent')
                if has_bg or has_border:
                    shape_kind = MSO_SHAPE.ROUNDED_RECTANGLE if st.borderRadius >= 4 else MSO_SHAPE.RECTANGLE
                    box = slide.shapes.add_shape(shape_kind, left, top, width, height)
                    if has_bg:
                        box.fill.solid()
                        box.fill.fore_color.rgb = _parse_rgb(st.backgroundColor, theme.surface)
                    else:
                        box.fill.background()
                    if has_border:
                        box.line.color.rgb = _parse_rgb(st.borderColor, theme.border)
                        box.line.width = Pt(max(0.5, st.borderWidth))
                    else:
                        box.line.fill.background()
                else:
                    box = slide.shapes.add_textbox(left, top, width, height)
                if el.rotation:
                    box.rotation = float(el.rotation)

                tf = box.text_frame
                tf.word_wrap = True
                pad = Inches((max(0, st.padding) / logical_w) * slide_w_in)
                tf.margin_left = pad
                tf.margin_right = pad
                tf.margin_top = pad
                tf.margin_bottom = pad
                if el.role == 'badge':
                    tf.vertical_anchor = MSO_ANCHOR.MIDDLE

                lines = (el.text or '').split('\n')
                for idx, line in enumerate(lines):
                    p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
                    p.alignment = _alignment(st.textAlign)
                    p.line_spacing = max(1.0, min(2.2, float(st.lineHeight or 1.3)))
                    run = p.add_run()
                    run.text = line
                    run.font.name = _safe_font(st.fontFamily)
                    run.font.size = Pt(max(8, st.fontSize * pt_scale))
                    run.font.bold = _is_bold(st.fontWeight)
                    run.font.italic = st.fontStyle == 'italic'
                    run.font.underline = st.textDecoration == 'underline'
                    run.font.color.rgb = _parse_rgb(st.color, theme.text)

            elif el.type == 'bullets':
                has_bg = bool(st.backgroundColor and st.backgroundColor.lower() != 'transparent')
                has_border = bool(st.borderWidth > 0 and st.borderColor and st.borderColor.lower() != 'transparent')
                if has_bg or has_border:
                    shape_kind = MSO_SHAPE.ROUNDED_RECTANGLE if st.borderRadius >= 4 else MSO_SHAPE.RECTANGLE
                    box = slide.shapes.add_shape(shape_kind, left, top, width, height)
                    if has_bg:
                        box.fill.solid()
                        box.fill.fore_color.rgb = _parse_rgb(st.backgroundColor, theme.surface)
                    else:
                        box.fill.background()
                    if has_border:
                        box.line.color.rgb = _parse_rgb(st.borderColor, theme.border)
                        box.line.width = Pt(max(0.5, st.borderWidth))
                    else:
                        box.line.fill.background()
                else:
                    box = slide.shapes.add_textbox(left, top, width, height)
                if el.rotation:
                    box.rotation = float(el.rotation)
                tf = box.text_frame
                tf.word_wrap = True
                pad = Inches((max(2, st.padding) / logical_w) * slide_w_in)
                tf.margin_left = pad
                tf.margin_right = pad
                tf.margin_top = pad
                tf.margin_bottom = pad

                items = el.items or ([el.text] if el.text else [])
                for idx, item in enumerate(items):
                    p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
                    p.alignment = _alignment(st.textAlign)
                    p.space_after = Pt(8)
                    p.line_spacing = max(1.1, min(2.0, float(st.lineHeight or 1.45)))
                    prefix = f'{idx + 1}. ' if el.ordered else '•  '
                    run = p.add_run()
                    run.text = prefix + item
                    run.font.name = _safe_font(st.fontFamily)
                    run.font.size = Pt(max(9, st.fontSize * pt_scale))
                    run.font.bold = _is_bold(st.fontWeight)
                    run.font.italic = st.fontStyle == 'italic'
                    run.font.color.rgb = _parse_rgb(st.color, theme.text)

            elif el.type == 'table' and el.table:
                tbl_data = el.table
                n_cols = max(1, len(tbl_data.headers))
                n_rows = 1 + len(tbl_data.rows)
                table_shape = slide.shapes.add_table(n_rows, n_cols, left, top, width, height)
                table = table_shape.table

                col_w = int(width / n_cols)
                for c in range(n_cols):
                    table.columns[c].width = col_w

                header_bg = _parse_rgb(tbl_data.headerBg, theme.primary)
                header_fg = _parse_rgb(tbl_data.headerColor, '#FFFFFF')
                row_bg_a = _parse_rgb(theme.background, '#FFFFFF')
                row_bg_b = _parse_rgb(theme.surface, '#F5F7F4')
                body_fg = _parse_rgb(st.color, theme.text)

                for c_idx, heading in enumerate(tbl_data.headers):
                    cell = table.cell(0, c_idx)
                    cell.fill.solid()
                    cell.fill.fore_color.rgb = header_bg
                    cell.vertical_anchor = MSO_ANCHOR.MIDDLE
                    p = cell.text_frame.paragraphs[0]
                    p.alignment = PP_ALIGN.LEFT
                    run = p.add_run()
                    run.text = heading
                    run.font.name = _safe_font(st.fontFamily)
                    run.font.size = Pt(max(9, (st.fontSize - 0.5) * pt_scale))
                    run.font.bold = True
                    run.font.color.rgb = header_fg

                for r_idx, row in enumerate(tbl_data.rows):
                    for c_idx in range(n_cols):
                        cell = table.cell(r_idx + 1, c_idx)
                        cell.fill.solid()
                        cell.fill.fore_color.rgb = row_bg_b if (tbl_data.striped and r_idx % 2 == 1) else row_bg_a
                        cell.vertical_anchor = MSO_ANCHOR.MIDDLE
                        p = cell.text_frame.paragraphs[0]
                        p.alignment = PP_ALIGN.LEFT
                        run = p.add_run()
                        run.text = row[c_idx] if c_idx < len(row) else ''
                        run.font.name = _safe_font(st.fontFamily)
                        run.font.size = Pt(max(8.5, (st.fontSize - 1) * pt_scale))
                        run.font.color.rgb = body_fg

            elif el.type == 'chart' and el.chart and el.chart.categories and el.chart.series:
                c_data = el.chart
                chart_data = CategoryChartData()
                chart_data.categories = c_data.categories
                for ser in c_data.series:
                    chart_data.add_series(ser.name, ser.values)

                chart_type_map = {
                    'bar': XL_CHART_TYPE.COLUMN_CLUSTERED,
                    'line': XL_CHART_TYPE.LINE_MARKERS,
                    'pie': XL_CHART_TYPE.PIE,
                }
                xl_type = chart_type_map.get(c_data.chartType, XL_CHART_TYPE.COLUMN_CLUSTERED)
                graphic = slide.shapes.add_chart(xl_type, left, top, width, height, chart_data)
                chart = graphic.chart
                chart.has_legend = bool(c_data.showLegend or len(c_data.series) > 1 or c_data.chartType == 'pie')
                if chart.has_legend:
                    chart.legend.position = XL_LEGEND_POSITION.BOTTOM
                    chart.legend.include_in_layout = False
                    chart.legend.font.name = _safe_font(st.fontFamily)
                    chart.legend.font.size = Pt(10)
                    chart.legend.font.color.rgb = _parse_rgb(theme.text)

                if c_data.title:
                    chart.has_title = True
                    chart.chart_title.text_frame.text = c_data.title
                    for p in chart.chart_title.text_frame.paragraphs:
                        p.font.name = _safe_font(theme.headingFont)
                        p.font.size = Pt(13)
                        p.font.bold = True
                        p.font.color.rgb = _parse_rgb(theme.text)
                else:
                    chart.has_title = False

                # Apply theme chart palette
                try:
                    plot = chart.plots[0]
                    if c_data.chartType == 'pie' and plot.series:
                        for p_idx, point in enumerate(plot.series[0].points):
                            point.format.fill.solid()
                            point.format.fill.fore_color.rgb = _parse_rgb(
                                chart_palette[p_idx % len(chart_palette)]
                            )
                    else:
                        for s_idx, series in enumerate(plot.series):
                            color_rgb = _parse_rgb(chart_palette[s_idx % len(chart_palette)])
                            if c_data.chartType == 'line':
                                series.format.line.color.rgb = color_rgb
                                series.format.line.width = Pt(2.2)
                            else:
                                series.format.fill.solid()
                                series.format.fill.fore_color.rgb = color_rgb
                except Exception:
                    pass

            elif el.type == 'image' and el.image:
                img_bytes = _decode_data_url_image(el.image.src) if not el.image.isPlaceholder else None
                if img_bytes:
                    try:
                        slide.shapes.add_picture(io.BytesIO(img_bytes), left, top, width=width, height=height)
                    except Exception:
                        img_bytes = None
                if not img_bytes:
                    # Clean editable placeholder card for visual suggestion
                    ph = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width, height)
                    ph.fill.solid()
                    ph.fill.fore_color.rgb = _parse_rgb(st.backgroundColor, theme.surface)
                    ph.line.color.rgb = _parse_rgb(st.borderColor, theme.border)
                    ph.line.width = Pt(1.2)
                    tf = ph.text_frame
                    tf.word_wrap = True
                    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
                    tf.margin_left = Inches(0.2)
                    tf.margin_right = Inches(0.2)
                    p1 = tf.paragraphs[0]
                    p1.alignment = PP_ALIGN.CENTER
                    r1 = p1.add_run()
                    r1.text = 'VISUAL SUGGESTION'
                    r1.font.name = _safe_font(theme.headingFont)
                    r1.font.size = Pt(10)
                    r1.font.bold = True
                    r1.font.color.rgb = _parse_rgb(theme.primary)

                    p2 = tf.add_paragraph()
                    p2.alignment = PP_ALIGN.CENTER
                    p2.space_before = Pt(8)
                    r2 = p2.add_run()
                    r2.text = el.image.visualPrompt or el.image.caption or 'Insert image here'
                    r2.font.name = _safe_font(theme.bodyFont)
                    r2.font.size = Pt(12)
                    r2.font.color.rgb = _parse_rgb(theme.mutedText)

        # Preserve speaker notes
        if slide_data.speakerNotes:
            notes_slide = slide.notes_slide
            notes_tf = notes_slide.notes_text_frame
            notes_tf.text = slide_data.speakerNotes

    out = io.BytesIO()
    prs.save(out)
    out.seek(0)
    return out
