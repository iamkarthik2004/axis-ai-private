"""Pydantic schemas for AXIS Presentation AI Studio."""
from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field


AspectRatio = Literal['16:9', '4:3']
ElementType = Literal['text', 'bullets', 'shape', 'chart', 'table', 'image']
LayoutType = Literal[
    'title',
    'title_content',
    'two_column',
    'image_text',
    'comparison',
    'chart',
    'table',
    'timeline',
    'statistics',
    'conclusion',
    'thank_you',
    'blank',
]
EditScope = Literal['element', 'current_slide', 'selected_slides', 'entire_presentation']


class ElementStyle(BaseModel):
    fontFamily: str = 'Calibri'
    fontSize: float = 16
    fontWeight: str = 'normal'
    fontStyle: str = 'normal'
    textDecoration: str = 'none'
    color: str = '#1C2420'
    textAlign: Literal['left', 'center', 'right'] = 'left'
    lineHeight: float = 1.4
    backgroundColor: str = 'transparent'
    borderColor: str = 'transparent'
    borderWidth: float = 0
    borderRadius: float = 0
    padding: float = 8


class ChartSeries(BaseModel):
    name: str
    values: list[float]


class ChartData(BaseModel):
    chartType: Literal['bar', 'line', 'pie'] = 'bar'
    title: str = ''
    categories: list[str] = Field(default_factory=list)
    series: list[ChartSeries] = Field(default_factory=list)
    showLegend: bool = True
    unit: str = ''


class TableData(BaseModel):
    headers: list[str] = Field(default_factory=list)
    rows: list[list[str]] = Field(default_factory=list)
    headerBg: str = ''
    headerColor: str = '#FFFFFF'
    striped: bool = True


class ImageData(BaseModel):
    src: str = ''
    alt: str = ''
    caption: str = ''
    visualPrompt: str = ''
    isPlaceholder: bool = True
    fit: Literal['cover', 'contain'] = 'cover'


class SlideElement(BaseModel):
    id: str
    type: ElementType
    role: str = 'body'
    x: float
    y: float
    width: float
    height: float
    zIndex: int = 1
    opacity: float = 1.0
    rotation: float = 0.0
    text: str = ''
    items: list[str] = Field(default_factory=list)
    ordered: bool = False
    shapeType: Literal['rectangle', 'roundedRect', 'circle', 'line', 'arrow'] = 'rectangle'
    chart: ChartData | None = None
    table: TableData | None = None
    image: ImageData | None = None
    style: ElementStyle = Field(default_factory=ElementStyle)


class Slide(BaseModel):
    id: str
    layout: LayoutType = 'title_content'
    title: str = 'Untitled Slide'
    subtitle: str = ''
    backgroundColor: str = '#FFFFFF'
    speakerNotes: str = ''
    sourceReferences: list[str] = Field(default_factory=list)
    elements: list[SlideElement] = Field(default_factory=list)


class ThemeConfig(BaseModel):
    id: str = 'minimal'
    name: str = 'Minimal'
    description: str = ''
    background: str = '#FFFFFF'
    surface: str = '#F5F7F4'
    primary: str = '#234F39'
    secondary: str = '#53685B'
    accent: str = '#3B7049'
    text: str = '#1C2420'
    mutedText: str = '#64726A'
    border: str = '#DCE4DC'
    headingFont: str = 'Calibri'
    bodyFont: str = 'Calibri'
    chartColors: list[str] = Field(default_factory=list)


class Dimensions(BaseModel):
    width: int = 960
    height: int = 540


class PresentationConfig(BaseModel):
    slideCount: str = 'auto'
    presentationType: str = ''
    targetAudience: str = ''
    language: str = 'English'
    detailLevel: str = 'Balanced'
    aspectRatio: AspectRatio = '16:9'
    theme: str = ''
    customBackground: str = ''
    customThemeStyle: str = ''
    includeCharts: bool = True
    includeSpeakerNotes: bool = True
    includeVisualSuggestions: bool = True
    templateId: str = ''


class PresentationModel(BaseModel):
    id: str
    title: str
    description: str = ''
    aspectRatio: AspectRatio = '16:9'
    dimensions: Dimensions = Field(default_factory=Dimensions)
    theme: ThemeConfig = Field(default_factory=ThemeConfig)
    config: PresentationConfig = Field(default_factory=PresentationConfig)
    slides: list[Slide] = Field(default_factory=list)
    sourceFiles: list[str] = Field(default_factory=list)
    aiHistory: list[dict[str, Any]] = Field(default_factory=list)
    createdAt: float = 0.0
    updatedAt: float = 0.0


# --- API Request Models ---

class GeneratePresentationRequest(BaseModel):
    prompt: str = ''
    config: PresentationConfig = Field(default_factory=PresentationConfig)
    referenceText: str = ''
    sourceFiles: list[str] = Field(default_factory=list)
    explicitFields: list[str] = Field(default_factory=list)


class CreateBlankRequest(BaseModel):
    title: str = 'Untitled Presentation'
    aspectRatio: AspectRatio = '16:9'
    theme: str = 'normal'
    customBackground: str = ''


class RenamePresentationRequest(BaseModel):
    title: str


class BulkDeleteRequest(BaseModel):
    ids: list[str] = Field(default_factory=list)


class AIEditRequest(BaseModel):
    instruction: str
    scope: EditScope = 'current_slide'
    presentation: dict[str, Any]
    currentSlideId: str = ''
    selectedSlideIds: list[str] = Field(default_factory=list)
    selectedElementId: str = ''
    referenceText: str = ''
    sourceFiles: list[str] = Field(default_factory=list)


class SpeakerNotesRequest(BaseModel):
    presentationTitle: str = ''
    presentationDescription: str = ''
    language: str = 'English'
    audience: str = 'General audience'
    slides: list[dict[str, Any]]


# --- Gemini Structured Output Schemas (kept flat/clean for reliable JSON decoding) ---

class PlannedSlideOutline(BaseModel):
    slideNumber: int
    title: str
    layout: LayoutType
    purpose: str
    needsChart: bool = False
    needsTable: bool = False
    needsVisualSuggestion: bool = False


class PresentationOutlinePlan(BaseModel):
    title: str
    description: str
    recommendedTheme: str = 'minimal'
    slides: list[PlannedSlideOutline]


class GeneratedChartSpec(BaseModel):
    chartType: Literal['bar', 'line', 'pie'] = 'bar'
    title: str = ''
    categories: list[str] = Field(default_factory=list)
    seriesName: str = 'Values'
    values: list[float] = Field(default_factory=list)
    secondarySeriesName: str = ''
    secondaryValues: list[float] = Field(default_factory=list)
    unit: str = ''


class GeneratedTableSpec(BaseModel):
    headers: list[str] = Field(default_factory=list)
    rows: list[list[str]] = Field(default_factory=list)


class GeneratedMetricItem(BaseModel):
    value: str
    label: str
    detail: str = ''


class GeneratedTimelineStep(BaseModel):
    step: str
    heading: str
    detail: str


class GeneratedColumnSpec(BaseModel):
    heading: str
    bullets: list[str] = Field(default_factory=list)
    body: str = ''


class GeneratedSlideContent(BaseModel):
    layout: LayoutType
    title: str
    subtitle: str = ''
    bodyText: str = ''
    bullets: list[str] = Field(default_factory=list)
    leftColumn: GeneratedColumnSpec | None = None
    rightColumn: GeneratedColumnSpec | None = None
    metrics: list[GeneratedMetricItem] = Field(default_factory=list)
    timelineSteps: list[GeneratedTimelineStep] = Field(default_factory=list)
    chart: GeneratedChartSpec | None = None
    table: GeneratedTableSpec | None = None
    visualSuggestion: str = ''
    visualCaption: str = ''
    speakerNotes: str = ''
    sourceReferences: list[str] = Field(default_factory=list)


class GeneratedDeckPayload(BaseModel):
    title: str
    description: str
    slides: list[GeneratedSlideContent]


class AIElementPatch(BaseModel):
    elementId: str
    text: str | None = None
    items: list[str] | None = None
    color: str | None = None
    backgroundColor: str | None = None
    fontSize: float | None = None
    fontWeight: str | None = None
    textAlign: Literal['left', 'center', 'right'] | None = None


class SlideNotesOutput(BaseModel):
    slideId: str
    speakerNotes: str


class SlideUpdateById(BaseModel):
    slideId: str
    slide: GeneratedSlideContent


class AIEditResponseSchema(BaseModel):
    assistantReply: str
    summaryOfChanges: str
    isMajorChange: bool = False
    actionType: Literal[
        'update_element',
        'update_slide',
        'add_slide',
        'update_multiple_slides',
        'change_theme',
        'update_speaker_notes',
        'advice_only',
    ]
    targetThemeId: str = ''
    elementPatch: AIElementPatch | None = None
    updatedSlide: GeneratedSlideContent | None = None
    newSlide: GeneratedSlideContent | None = None
    insertAfterSlideId: str = ''
    updatedSlidesById: list[SlideUpdateById] = Field(default_factory=list)
    updatedNotes: list[SlideNotesOutput] = Field(default_factory=list)


class SpeakerNotesBatchOutput(BaseModel):
    notes: list[SlideNotesOutput]
