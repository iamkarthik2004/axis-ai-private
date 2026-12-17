/** Curated themes, layouts, presets, and constants for AXIS Presentation AI Studio. */

export const PRESENTATION_THEMES = [
  {
    id: 'normal',
    name: 'Normal (Plain White)',
    description: 'Clean plain white canvas with crisp black text and subtle neutral accents.',
    background: '#FFFFFF',
    surface: '#F9FAFB',
    primary: '#111827',
    secondary: '#4B5563',
    accent: '#374151',
    text: '#111827',
    mutedText: '#6B7280',
    border: '#E5E7EB',
    headingFont: 'Arial',
    bodyFont: 'Calibri',
    chartColors: ['#1F2937', '#4B5563', '#234F39', '#2563EB', '#D97706', '#6B7280'],
  },
  {
    id: 'minimal',
    name: 'Minimal',
    description: 'Clean editorial whitespace with crisp typography and sage accents.',
    background: '#FFFFFF',
    surface: '#F5F7F4',
    primary: '#234F39',
    secondary: '#53685B',
    accent: '#3B7049',
    text: '#1C2420',
    mutedText: '#64726A',
    border: '#DCE4DC',
    headingFont: 'Calibri',
    bodyFont: 'Calibri',
    chartColors: ['#234F39', '#4E8264', '#86AB8C', '#B4CBB5', '#2F4858', '#95723C'],
  },
  {
    id: 'corporate',
    name: 'Corporate',
    description: 'Executive navy and slate palette suited for boardrooms and clients.',
    background: '#FFFFFF',
    surface: '#F2F5F9',
    primary: '#1B365D',
    secondary: '#3B5B8A',
    accent: '#2563EB',
    text: '#162133',
    mutedText: '#5A687C',
    border: '#D8E1EC',
    headingFont: 'Arial',
    bodyFont: 'Calibri',
    chartColors: ['#1B365D', '#2E5B9A', '#4A89DC', '#7FA8E3', '#2B7A78', '#D97706'],
  },
  {
    id: 'academic',
    name: 'Academic',
    description: 'Scholarly serif headings with warm paper tones and subtle burgundy.',
    background: '#FAF9F6',
    surface: '#F1EFEA',
    primary: '#2C3E50',
    secondary: '#7A2E3A',
    accent: '#7A2E3A',
    text: '#1F2933',
    mutedText: '#5F6C7B',
    border: '#DFDBD2',
    headingFont: 'Georgia',
    bodyFont: 'Calibri',
    chartColors: ['#2C3E50', '#7A2E3A', '#3D6B68', '#A6633C', '#5C6F82', '#9C8A64'],
  },
  {
    id: 'modern',
    name: 'Modern',
    description: 'Balanced contemporary layout inspired by AXIS forest and sage.',
    background: '#F8FAF8',
    surface: '#ECF2ED',
    primary: '#1E4A36',
    secondary: '#3A6B52',
    accent: '#2D7D5B',
    text: '#18241E',
    mutedText: '#5B6E62',
    border: '#D4E0D6',
    headingFont: 'Trebuchet MS',
    bodyFont: 'Calibri',
    chartColors: ['#1E4A36', '#2D7D5B', '#589F7F', '#95C4AA', '#355070', '#B56576'],
  },
  {
    id: 'technology',
    name: 'Technology',
    description: 'High-contrast dark slate canvas with crisp cyan and teal data tones.',
    background: '#0F172A',
    surface: '#1E293B',
    primary: '#38BDF8',
    secondary: '#2DD4BF',
    accent: '#38BDF8',
    text: '#F1F5F9',
    mutedText: '#94A3B8',
    border: '#334155',
    headingFont: 'Trebuchet MS',
    bodyFont: 'Arial',
    chartColors: ['#38BDF8', '#2DD4BF', '#818CF8', '#F59E0B', '#FB7185', '#34D399'],
  },
  {
    id: 'research',
    name: 'Research',
    description: 'Structured analytical layout with crisp indigo and cool neutral cards.',
    background: '#F8FAFC',
    surface: '#EEF2F7',
    primary: '#312E81',
    secondary: '#475569',
    accent: '#4F46E5',
    text: '#0F172A',
    mutedText: '#64748B',
    border: '#CBD5E1',
    headingFont: 'Arial',
    bodyFont: 'Calibri',
    chartColors: ['#312E81', '#4F46E5', '#0D9488', '#64748B', '#D97706', '#0284C7'],
  },
  {
    id: 'dark_professional',
    name: 'Dark Professional',
    description: 'Refined charcoal presentation theme with warm sage and stone highlights.',
    background: '#141A17',
    surface: '#1E2722',
    primary: '#A8D0AE',
    secondary: '#C5B89A',
    accent: '#7CB387',
    text: '#ECF2ED',
    mutedText: '#9AA99F',
    border: '#303E36',
    headingFont: 'Calibri',
    bodyFont: 'Calibri',
    chartColors: ['#A8D0AE', '#6CA67B', '#D4C29A', '#6B9AC4', '#D98A6C', '#8F9EA8'],
  },
  {
    id: 'elegant',
    name: 'Elegant',
    description: 'Editorial ivory canvas with warm espresso typography and muted bronze.',
    background: '#FBF8F3',
    surface: '#F2ECE1',
    primary: '#2C2420',
    secondary: '#8C6B4A',
    accent: '#9A7B56',
    text: '#241E1B',
    mutedText: '#6D625A',
    border: '#E2D8C8',
    headingFont: 'Georgia',
    bodyFont: 'Calibri',
    chartColors: ['#2C2420', '#8C6B4A', '#4A6B5D', '#B59A7B', '#6A5D7B', '#A35D53'],
  },
];

export const SLIDE_LAYOUTS = [
  { id: 'title', name: 'Title Slide', short: 'Title' },
  { id: 'title_content', name: 'Title & Content', short: 'Content' },
  { id: 'two_column', name: 'Two-Column', short: '2-Column' },
  { id: 'image_text', name: 'Image & Text', short: 'Image + Text' },
  { id: 'comparison', name: 'Comparison', short: 'Compare' },
  { id: 'chart', name: 'Chart', short: 'Chart' },
  { id: 'table', name: 'Table', short: 'Table' },
  { id: 'timeline', name: 'Timeline', short: 'Timeline' },
  { id: 'statistics', name: 'Statistics', short: 'Metrics' },
  { id: 'conclusion', name: 'Conclusion', short: 'Summary' },
  { id: 'thank_you', name: 'Thank You', short: 'Closing' },
  { id: 'blank', name: 'Blank Canvas', short: 'Blank' },
];

export const PRESENTATION_TYPES = [
  'Business',
  'Academic',
  'Project',
  'Research',
  'Report',
  'Pitch Deck',
  'Training',
  'General',
];

export const SLIDE_COUNT_OPTIONS = [
  { value: 'auto', label: 'Normal (Auto)' },
  { value: '5', label: '5 slides' },
  { value: '8', label: '8 slides' },
  { value: '10', label: '10 slides' },
  { value: '12', label: '12 slides' },
  { value: '15', label: '15 slides' },
];

export const LANGUAGES = [
  'English',
  'Hindi',
  'Malayalam',
  'Spanish',
  'French',
  'German',
  'Arabic',
];

export const DETAIL_LEVELS = [
  { value: 'Concise', label: 'Concise — brief talking points' },
  { value: 'Balanced', label: 'Balanced — clear executive depth' },
  { value: 'Detailed', label: 'Detailed — comprehensive notes & takeaways' },
];

export const HOME_TEMPLATES = [
  {
    id: 'executive_business',
    name: 'Executive Business Deck',
    description: 'Strategic overview, KPI highlights, roadmap and recommendations.',
    type: 'Business',
    theme: 'corporate',
    slideCount: '8',
    prompt: 'Create an executive business presentation covering market context, key initiatives, timeline, and strategic recommendations.',
  },
  {
    id: 'project_review',
    name: 'Project Proposal & Review',
    description: 'Objectives, architecture, milestones, risks, and expected impact.',
    type: 'Project',
    theme: 'modern',
    slideCount: '10',
    prompt: 'Create a structured project presentation outlining problem statement, objectives, methodology, timeline, and expected deliverables.',
  },
  {
    id: 'academic_lecture',
    name: 'Academic & Research Seminar',
    description: 'Literature background, methodology, findings, and discussion.',
    type: 'Academic',
    theme: 'academic',
    slideCount: '10',
    prompt: 'Create an academic seminar presentation with introduction, background, methodology, analysis, and conclusions.',
  },
  {
    id: 'technical_brief',
    name: 'Technical Architecture Brief',
    description: 'System design, data flow, comparison matrix, and deployment plan.',
    type: 'Research',
    theme: 'technology',
    slideCount: '8',
    prompt: 'Create a technical architecture presentation covering system components, design trade-offs, performance metrics, and implementation roadmap.',
  },
];

export const EXAMPLE_PROMPTS = [
  'Create a 10-slide presentation about artificial intelligence.',
  'Generate a project presentation from my uploaded report.',
  'Create a professional business presentation with charts and recommendations.',
  'Convert my uploaded document into an academic presentation.',
];

export const AI_EDIT_SUGGESTIONS = [
  'Make this slide more professional.',
  'Reduce the amount of text on this slide.',
  'Change the title.',
  'Add a chart using the available data.',
  'Add a new slide explaining the advantages.',
  'Rewrite this slide in simple English.',
  'Change the entire presentation theme.',
  'Generate speaker notes.',
  'Improve the layout without changing the content.',
];

export const FONT_FAMILIES = [
  'Calibri',
  'Arial',
  'Georgia',
  'Trebuchet MS',
  'Cambria',
  'Verdana',
  'Consolas',
];

export const FONT_COMBINATIONS = [
  { name: 'Clean Sans', headingFont: 'Calibri', bodyFont: 'Calibri' },
  { name: 'Executive Sans', headingFont: 'Arial', bodyFont: 'Calibri' },
  { name: 'Editorial Serif', headingFont: 'Georgia', bodyFont: 'Calibri' },
  { name: 'Modern Geometric', headingFont: 'Trebuchet MS', bodyFont: 'Arial' },
  { name: 'Scholarly Classic', headingFont: 'Cambria', bodyFont: 'Calibri' },
];

export const COLOR_PALETTES = [
  { name: 'AXIS Sage', primary: '#234F39', accent: '#3B7049', surface: '#F5F7F4', background: '#FFFFFF', text: '#1C2420' },
  { name: 'Executive Navy', primary: '#1B365D', accent: '#2563EB', surface: '#F2F5F9', background: '#FFFFFF', text: '#162133' },
  { name: 'Academic Burgundy', primary: '#2C3E50', accent: '#7A2E3A', surface: '#F1EFEA', background: '#FAF9F6', text: '#1F2933' },
  { name: 'Indigo Research', primary: '#312E81', accent: '#4F46E5', surface: '#EEF2F7', background: '#F8FAFC', text: '#0F172A' },
  { name: 'Obsidian Cyan', primary: '#38BDF8', accent: '#2DD4BF', surface: '#1E293B', background: '#0F172A', text: '#F1F5F9' },
  { name: 'Dark Sage', primary: '#A8D0AE', accent: '#7CB387', surface: '#1E2722', background: '#141A17', text: '#ECF2ED' },
  { name: 'Warm Bronze', primary: '#2C2420', accent: '#9A7B56', surface: '#F2ECE1', background: '#FBF8F3', text: '#241E1B' },
];

export const GENERATION_STAGES = [
  { id: 'requirements', label: 'Understanding your requirements' },
  { id: 'documents', label: 'Processing reference documents' },
  { id: 'planning', label: 'Planning presentation structure' },
  { id: 'content', label: 'Generating slide content' },
  { id: 'layouts', label: 'Preparing slide layouts' },
  { id: 'validation', label: 'Validating the presentation' },
  { id: 'opening', label: 'Opening Presentation Studio' },
];

export const ALLOWED_REF_EXTENSIONS = ['.pdf', '.docx', '.pptx', '.txt', '.md', '.csv', '.xlsx'];

export function isSupportedRefFile(file) {
  const name = (file?.name || '').toLowerCase();
  return ALLOWED_REF_EXTENSIONS.some((ext) => name.endsWith(ext));
}

export function getThemeById(id) {
  return PRESENTATION_THEMES.find((t) => t.id === id) || PRESENTATION_THEMES[0];
}
