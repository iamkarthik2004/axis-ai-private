"""Curated presentation themes and layout definitions for AXIS Presentation Studio."""
import re
from typing import Any

THEMES: dict[str, dict[str, Any]] = {
    'normal': {
        'id': 'normal',
        'name': 'Normal (Plain White)',
        'description': 'Clean plain white canvas with crisp black text and subtle neutral accents.',
        'background': '#FFFFFF',
        'surface': '#F9FAFB',
        'primary': '#111827',
        'secondary': '#4B5563',
        'accent': '#374151',
        'text': '#111827',
        'mutedText': '#6B7280',
        'border': '#E5E7EB',
        'headingFont': 'Arial',
        'bodyFont': 'Calibri',
        'chartColors': ['#1F2937', '#4B5563', '#234F39', '#2563EB', '#D97706', '#6B7280'],
    },
    'minimal': {
        'id': 'minimal',
        'name': 'Minimal',
        'description': 'Clean editorial whitespace with crisp typography and sage accents.',
        'background': '#FFFFFF',
        'surface': '#F5F7F4',
        'primary': '#234F39',
        'secondary': '#53685B',
        'accent': '#3B7049',
        'text': '#1C2420',
        'mutedText': '#64726A',
        'border': '#DCE4DC',
        'headingFont': 'Calibri',
        'bodyFont': 'Calibri',
        'chartColors': ['#234F39', '#4E8264', '#86AB8C', '#B4CBB5', '#2F4858', '#95723C'],
    },
    'corporate': {
        'id': 'corporate',
        'name': 'Corporate',
        'description': 'Executive navy and slate palette suited for boardrooms and clients.',
        'background': '#FFFFFF',
        'surface': '#F2F5F9',
        'primary': '#1B365D',
        'secondary': '#3B5B8A',
        'accent': '#2563EB',
        'text': '#162133',
        'mutedText': '#5A687C',
        'border': '#D8E1EC',
        'headingFont': 'Arial',
        'bodyFont': 'Calibri',
        'chartColors': ['#1B365D', '#2E5B9A', '#4A89DC', '#7FA8E3', '#2B7A78', '#D97706'],
    },
    'academic': {
        'id': 'academic',
        'name': 'Academic',
        'description': 'Scholarly serif headings with warm paper tones and subtle burgundy.',
        'background': '#FAF9F6',
        'surface': '#F1EFEA',
        'primary': '#2C3E50',
        'secondary': '#7A2E3A',
        'accent': '#7A2E3A',
        'text': '#1F2933',
        'mutedText': '#5F6C7B',
        'border': '#DFDBD2',
        'headingFont': 'Georgia',
        'bodyFont': 'Calibri',
        'chartColors': ['#2C3E50', '#7A2E3A', '#3D6B68', '#A6633C', '#5C6F82', '#9C8A64'],
    },
    'modern': {
        'id': 'modern',
        'name': 'Modern',
        'description': 'Balanced contemporary layout inspired by AXIS forest and sage.',
        'background': '#F8FAF8',
        'surface': '#ECF2ED',
        'primary': '#1E4A36',
        'secondary': '#3A6B52',
        'accent': '#2D7D5B',
        'text': '#18241E',
        'mutedText': '#5B6E62',
        'border': '#D4E0D6',
        'headingFont': 'Trebuchet MS',
        'bodyFont': 'Calibri',
        'chartColors': ['#1E4A36', '#2D7D5B', '#589F7F', '#95C4AA', '#355070', '#B56576'],
    },
    'technology': {
        'id': 'technology',
        'name': 'Technology',
        'description': 'High-contrast dark slate canvas with crisp cyan and teal data tones.',
        'background': '#0F172A',
        'surface': '#1E293B',
        'primary': '#38BDF8',
        'secondary': '#2DD4BF',
        'accent': '#38BDF8',
        'text': '#F1F5F9',
        'mutedText': '#94A3B8',
        'border': '#334155',
        'headingFont': 'Trebuchet MS',
        'bodyFont': 'Arial',
        'chartColors': ['#38BDF8', '#2DD4BF', '#818CF8', '#F59E0B', '#FB7185', '#34D399'],
    },
    'research': {
        'id': 'research',
        'name': 'Research',
        'description': 'Structured analytical layout with crisp indigo and cool neutral cards.',
        'background': '#F8FAFC',
        'surface': '#EEF2F7',
        'primary': '#312E81',
        'secondary': '#475569',
        'accent': '#4F46E5',
        'text': '#0F172A',
        'mutedText': '#64748B',
        'border': '#CBD5E1',
        'headingFont': 'Arial',
        'bodyFont': 'Calibri',
        'chartColors': ['#312E81', '#4F46E5', '#0D9488', '#64748B', '#D97706', '#0284C7'],
    },
    'dark_professional': {
        'id': 'dark_professional',
        'name': 'Dark Professional',
        'description': 'Refined charcoal presentation theme with warm sage and stone highlights.',
        'background': '#141A17',
        'surface': '#1E2722',
        'primary': '#A8D0AE',
        'secondary': '#C5B89A',
        'accent': '#7CB387',
        'text': '#ECF2ED',
        'mutedText': '#9AA99F',
        'border': '#303E36',
        'headingFont': 'Calibri',
        'bodyFont': 'Calibri',
        'chartColors': ['#A8D0AE', '#6CA67B', '#D4C29A', '#6B9AC4', '#D98A6C', '#8F9EA8'],
    },
    'elegant': {
        'id': 'elegant',
        'name': 'Elegant',
        'description': 'Editorial ivory canvas with warm espresso typography and muted bronze.',
        'background': '#FBF8F3',
        'surface': '#F2ECE1',
        'primary': '#2C2420',
        'secondary': '#8C6B4A',
        'accent': '#9A7B56',
        'text': '#241E1B',
        'mutedText': '#6D625A',
        'border': '#E2D8C8',
        'headingFont': 'Georgia',
        'bodyFont': 'Calibri',
        'chartColors': ['#2C2420', '#8C6B4A', '#4A6B5D', '#B59A7B', '#6A5D7B', '#A35D53'],
    },
}

LAYOUT_CATALOG: list[dict[str, str]] = [
    {'id': 'title', 'name': 'Title Slide', 'description': 'Opening title, subtitle, and presenter/context metadata.'},
    {'id': 'title_content', 'name': 'Title & Content', 'description': 'Classic slide with heading and structured bullets or body text.'},
    {'id': 'two_column', 'name': 'Two-Column Content', 'description': 'Balanced side-by-side content sections.'},
    {'id': 'image_text', 'name': 'Image & Text', 'description': 'Visual media or visual suggestion paired with key points.'},
    {'id': 'comparison', 'name': 'Comparison', 'description': 'Side-by-side comparison cards with distinct headers.'},
    {'id': 'chart', 'name': 'Chart', 'description': 'Data visualization with key takeaways.'},
    {'id': 'table', 'name': 'Table', 'description': 'Structured tabular data with concise summary.'},
    {'id': 'timeline', 'name': 'Timeline', 'description': 'Sequential milestones or workflow stages.'},
    {'id': 'statistics', 'name': 'Statistics', 'description': 'Highlighted key metrics or quantitative callouts.'},
    {'id': 'conclusion', 'name': 'Conclusion', 'description': 'Executive summary and recommended next steps.'},
    {'id': 'thank_you', 'name': 'Thank You', 'description': 'Closing slide with contact or Q&A prompt.'},
    {'id': 'blank', 'name': 'Blank', 'description': 'Empty canvas ready for custom composition.'},
]


def _is_dark_hex(hex_color: str) -> bool:
    raw = (hex_color or '').strip().lstrip('#')
    if len(raw) == 3:
        raw = ''.join(ch * 2 for ch in raw)
    if not re.fullmatch(r'[0-9a-fA-F]{6}', raw):
        return False
    r, g, b = int(raw[0:2], 16), int(raw[2:4], 16), int(raw[4:6], 16)
    luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
    return luminance < 0.48


def build_custom_theme(bg_hex: str) -> dict[str, Any]:
    """Build a readable presentation theme around any user-selected custom background color."""
    cleaned = (bg_hex or '').strip()
    if not re.fullmatch(r'#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3}', cleaned):
        return dict(THEMES['normal'])
    if _is_dark_hex(cleaned):
        return {
            'id': 'custom',
            'name': 'Custom Background',
            'description': 'Custom user-selected dark background with high-contrast typography.',
            'background': cleaned,
            'surface': '#1F2933',
            'primary': '#A8D0AE',
            'secondary': '#94A3B8',
            'accent': '#5FD195',
            'text': '#F3F6F4',
            'mutedText': '#A7B5AC',
            'border': '#334239',
            'headingFont': 'Arial',
            'bodyFont': 'Calibri',
            'chartColors': ['#5FD195', '#38BDF8', '#A8D0AE', '#F59E0B', '#FB7185', '#94A3B8'],
        }
    return {
        'id': 'custom',
        'name': 'Custom Background',
        'description': 'Custom user-selected light background with crisp readable typography.',
        'background': cleaned,
        'surface': '#FFFFFF' if cleaned.upper() != '#FFFFFF' else '#F8FAFC',
        'primary': '#1E4A36',
        'secondary': '#4B5563',
        'accent': '#08783E',
        'text': '#111827',
        'mutedText': '#4B5563',
        'border': '#D5DEE0',
        'headingFont': 'Arial',
        'bodyFont': 'Calibri',
        'chartColors': ['#08783E', '#1E4A36', '#2563EB', '#4B5563', '#D97706', '#0D9488'],
    }


def get_theme(theme_id: str | None, custom_background: str | None = None) -> dict[str, Any]:
    key = (theme_id or '').strip().lower().replace(' ', '_').replace('-', '_')
    if key == 'custom' and custom_background:
        return build_custom_theme(custom_background)
    if not key:
        return dict(THEMES['normal'])
    return dict(THEMES.get(key, THEMES['normal']))


def get_dimensions(aspect_ratio: str | None) -> dict[str, int]:
    if aspect_ratio == '4:3':
        return {'width': 960, 'height': 720}
    return {'width': 960, 'height': 540}
