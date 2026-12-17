import React, { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Upload } from 'lucide-react';

/** Crisp vector SVG chart renderer for bar, line, and pie charts. */
function SlideChart({ chart, theme, style }) {
  const palette = theme?.chartColors?.length
    ? theme.chartColors
    : ['#234F39', '#4E8264', '#86AB8C', '#2F4858', '#95723C', '#5A687C'];
  const textColor = style?.color || theme?.text || '#1C2420';
  const mutedColor = theme?.mutedText || '#64726A';
  const gridColor = theme?.border || '#DCE4DC';

  const categories = chart?.categories || [];
  const series = chart?.series || [];
  if (!categories.length || !series.length) {
    return (
      <div className="ps-chart-empty" style={{ color: mutedColor }}>
        Add numerical categories and series in Properties to display this chart.
      </div>
    );
  }

  const chartType = chart.chartType || 'bar';
  const unit = chart.unit ? ` ${chart.unit}` : '';

  if (chartType === 'pie') {
    const vals = (series[0]?.values || []).map((v) => Math.max(0, Number(v) || 0));
    const total = vals.reduce((acc, v) => acc + v, 0) || 1;
    let cumulative = 0;
    const cx = 135;
    const cy = 115;
    const r = 82;

    const slices = vals.map((v, idx) => {
      const startAngle = (cumulative / total) * Math.PI * 2 - Math.PI / 2;
      cumulative += v;
      const endAngle = (cumulative / total) * Math.PI * 2 - Math.PI / 2;
      const x1 = cx + r * Math.cos(startAngle);
      const y1 = cy + r * Math.sin(startAngle);
      const x2 = cx + r * Math.cos(endAngle);
      const y2 = cy + r * Math.sin(endAngle);
      const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
      const pct = Math.round((v / total) * 100);
      const d =
        vals.length === 1
          ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
          : `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
      return { d, color: palette[idx % palette.length], label: categories[idx] || `#${idx + 1}`, value: v, pct };
    });

    return (
      <div className="ps-chart-wrap" style={{ fontFamily: style?.fontFamily || theme?.bodyFont }}>
        {chart.title && (
          <div className="ps-chart-title" style={{ color: textColor }}>
            {chart.title}
          </div>
        )}
        <div className="ps-pie-body">
          <svg viewBox="0 0 270 230" className="ps-chart-svg">
            {slices.map((s, idx) => (
              <path key={idx} d={s.d} fill={s.color} stroke={theme?.surface || '#fff'} strokeWidth="2">
                <title>{`${s.label}: ${s.value}${unit} (${s.pct}%)`}</title>
              </path>
            ))}
          </svg>
          <div className="ps-pie-legend">
            {slices.map((s, idx) => (
              <div key={idx} className="ps-legend-item" style={{ color: textColor }}>
                <span className="ps-legend-dot" style={{ background: s.color }} />
                <span className="ps-legend-label">{s.label}</span>
                <strong className="ps-legend-val">
                  {s.pct}%
                </strong>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Bar or Line chart
  const allValues = series.flatMap((s) => (s.values || []).map((v) => Number(v) || 0));
  const maxVal = Math.max(...allValues, 1);
  const minVal = Math.min(...allValues, 0);
  const range = maxVal - minVal || 1;
  const vbW = 480;
  const vbH = 230;
  const padL = 46;
  const padR = 16;
  const padT = 18;
  const padB = 40;
  const plotW = vbW - padL - padR;
  const plotH = vbH - padT - padB;
  const ticks = 4;

  const yPos = (val) => padT + plotH - ((val - minVal) / range) * plotH;

  return (
    <div className="ps-chart-wrap" style={{ fontFamily: style?.fontFamily || theme?.bodyFont }}>
      {chart.title && (
        <div className="ps-chart-title" style={{ color: textColor }}>
          {chart.title}
        </div>
      )}
      <svg viewBox={`0 0 ${vbW} ${vbH}`} className="ps-chart-svg" preserveAspectRatio="xMidYMid meet">
        {Array.from({ length: ticks + 1 }, (_, i) => {
          const val = minVal + (range * i) / ticks;
          const y = yPos(val);
          return (
            <g key={i}>
              <line x1={padL} y1={y} x2={vbW - padR} y2={y} stroke={gridColor} strokeDasharray="3 3" strokeWidth="1" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill={mutedColor}>
                {Math.round(val * 10) / 10}
              </text>
            </g>
          );
        })}

        {chartType === 'bar' && (() => {
          const groupW = plotW / Math.max(1, categories.length);
          const barW = Math.min(34, Math.max(10, (groupW * 0.68) / Math.max(1, series.length)));
          const zeroY = yPos(Math.max(0, minVal));
          return categories.map((cat, cIdx) => {
            const groupCenter = padL + groupW * cIdx + groupW / 2;
            const totalBarsW = barW * series.length + 4 * (series.length - 1);
            const startX = groupCenter - totalBarsW / 2;
            return (
              <g key={cIdx}>
                {series.map((ser, sIdx) => {
                  const val = Number(ser.values?.[cIdx]) || 0;
                  const topY = yPos(val);
                  const h = Math.max(2, Math.abs(zeroY - topY));
                  const y = val >= 0 ? topY : zeroY;
                  const x = startX + sIdx * (barW + 4);
                  return (
                    <g key={sIdx}>
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={h}
                        rx="3"
                        fill={palette[sIdx % palette.length]}
                      >
                        <title>{`${cat} (${ser.name}): ${val}${unit}`}</title>
                      </rect>
                      <text x={x + barW / 2} y={Math.max(11, y - 4)} textAnchor="middle" fontSize="9.5" fill={textColor}>
                        {val}
                      </text>
                    </g>
                  );
                })}
                <text
                  x={groupCenter}
                  y={vbH - 14}
                  textAnchor="middle"
                  fontSize="10"
                  fill={mutedColor}
                >
                  {String(cat).length > 12 ? `${String(cat).slice(0, 11)}…` : cat}
                </text>
              </g>
            );
          });
        })()}

        {chartType === 'line' && (() => {
          const stepX = categories.length > 1 ? plotW / (categories.length - 1) : plotW / 2;
          return (
            <g>
              {series.map((ser, sIdx) => {
                const color = palette[sIdx % palette.length];
                const pts = categories.map((_, cIdx) => {
                  const val = Number(ser.values?.[cIdx]) || 0;
                  const x = padL + (categories.length > 1 ? stepX * cIdx : plotW / 2);
                  const y = yPos(val);
                  return { x, y, val };
                });
                const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
                return (
                  <g key={sIdx}>
                    <path d={d} fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                    {pts.map((p, i) => (
                      <g key={i}>
                        <circle cx={p.x} cy={p.y} r="4.2" fill={color} stroke={theme?.surface || '#fff'} strokeWidth="1.5">
                          <title>{`${categories[i]} (${ser.name}): ${p.val}${unit}`}</title>
                        </circle>
                        <text x={p.x} y={Math.max(11, p.y - 8)} textAnchor="middle" fontSize="9.5" fill={textColor}>
                          {p.val}
                        </text>
                      </g>
                    ))}
                  </g>
                );
              })}
              {categories.map((cat, cIdx) => {
                const x = padL + (categories.length > 1 ? stepX * cIdx : plotW / 2);
                return (
                  <text key={cIdx} x={x} y={vbH - 14} textAnchor="middle" fontSize="10" fill={mutedColor}>
                    {String(cat).length > 12 ? `${String(cat).slice(0, 11)}…` : cat}
                  </text>
                );
              })}
            </g>
          );
        })()}
      </svg>
      {(chart.showLegend || series.length > 1) && (
        <div className="ps-chart-legend">
          {series.map((ser, idx) => (
            <span key={idx} className="ps-legend-item" style={{ color: mutedColor }}>
              <span className="ps-legend-dot" style={{ background: palette[idx % palette.length] }} />
              {ser.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

const RESIZE_HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

export default function SlideRenderer({
  slide,
  theme,
  dimensions = { width: 960, height: 540 },
  scale = 1,
  interactive = false,
  selectedElementId = null,
  editingElementId,
  onChangeEditingId,
  onSelectElement,
  onChangeElement,
  onCommitElementChange,
  onUploadElementImage,
  onElementContextMenu,
  showGrid = false,
  slideNumber,
  showSlideNumber = false,
}) {
  const [internalEditingId, setInternalEditingId] = useState(null);
  const [guides, setGuides] = useState({ v: null, h: null });
  const [hud, setHud] = useState(null);
  const dragRef = useRef(null);
  const w = dimensions?.width || 960;
  const h = dimensions?.height || 540;

  const isControlledEdit = editingElementId !== undefined;
  const editingId = isControlledEdit ? editingElementId : internalEditingId;
  const setEditingId = (val) => {
    if (isControlledEdit) {
      onChangeEditingId?.(val);
    } else {
      setInternalEditingId(val);
    }
  };

  useEffect(() => {
    if (selectedElementId !== editingId) {
      setEditingId(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedElementId]);

  useEffect(() => {
    setEditingId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slide?.id]);

  if (!slide) return null;

  const startPointerInteraction = (e, el, mode, handle = null) => {
    if (!interactive || e.button !== 0) return;
    if (editingId === el.id) return;
    e.stopPropagation();
    onSelectElement?.(el.id);

    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { x: el.x, y: el.y, width: el.width, height: el.height };
    let moved = false;
    const SNAP = 6;

    dragRef.current = { orig };

    const onMove = (moveEvent) => {
      const dx = (moveEvent.clientX - startX) / (scale || 1);
      const dy = (moveEvent.clientY - startY) / (scale || 1);
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) moved = true;
      if (!moved) return;

      let nx = orig.x;
      let ny = orig.y;
      let nw = orig.width;
      let nh = orig.height;
      let vGuide = null;
      let hGuide = null;

      if (mode === 'move') {
        nx = Math.round(orig.x + dx);
        ny = Math.round(orig.y + dy);

        // Snap to slide horizontal center, left margin (48), right margin (w - 48)
        const centerX = nx + nw / 2;
        if (!moveEvent.altKey) {
          if (Math.abs(centerX - w / 2) <= SNAP) {
            nx = Math.round(w / 2 - nw / 2);
            vGuide = w / 2;
          } else if (Math.abs(nx - 48) <= SNAP) {
            nx = 48;
            vGuide = 48;
          } else if (Math.abs(nx + nw - (w - 48)) <= SNAP) {
            nx = w - 48 - nw;
            vGuide = w - 48;
          }

          // Snap to slide vertical center or top/bottom margins
          const centerY = ny + nh / 2;
          if (Math.abs(centerY - h / 2) <= SNAP) {
            ny = Math.round(h / 2 - nh / 2);
            hGuide = h / 2;
          } else if (Math.abs(ny - 40) <= SNAP) {
            ny = 40;
            hGuide = 40;
          } else if (Math.abs(ny + nh - (h - 40)) <= SNAP) {
            ny = h - 40 - nh;
            hGuide = h - 40;
          }
        }
        setHud({ text: `${nx}, ${ny}`, x: nx, y: Math.max(6, ny - 24) });
      } else if (mode === 'resize' && handle) {
        if (handle.includes('e')) nw = Math.max(36, Math.round(orig.width + dx));
        if (handle.includes('s')) nh = Math.max(16, Math.round(orig.height + dy));
        if (handle.includes('w')) {
          const nextW = Math.max(36, Math.round(orig.width - dx));
          nx = Math.round(orig.x + (orig.width - nextW));
          nw = nextW;
        }
        if (handle.includes('n')) {
          const nextH = Math.max(16, Math.round(orig.height - dy));
          ny = Math.round(orig.y + (orig.height - nextH));
          nh = nextH;
        }
        setHud({ text: `${nw} × ${nh}`, x: nx, y: Math.max(6, ny - 24) });
      }

      setGuides({ v: vGuide, h: hGuide });
      onChangeElement?.(el.id, { x: nx, y: ny, width: nw, height: nh }, false);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setGuides({ v: null, h: null });
      setHud(null);
      if (moved) {
        onCommitElementChange?.();
      }
      dragRef.current = null;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const ordered = [...(slide.elements || [])].sort((a, b) => (a.zIndex || 1) - (b.zIndex || 1));

  return (
    <div
      className="ps-slide-viewport"
      style={{
        width: `${w * scale}px`,
        height: `${h * scale}px`,
      }}
    >
      <div
        className={`ps-slide-stage ${interactive ? 'is-interactive' : ''} ${
          interactive && showGrid ? 'has-grid' : ''
        }`}
        style={{
          width: `${w}px`,
          height: `${h}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          backgroundColor: slide.backgroundColor || theme?.background || '#FFFFFF',
          fontFamily: theme?.bodyFont || 'Calibri, Arial, sans-serif',
        }}
        onPointerDown={(e) => {
          if (interactive && e.target === e.currentTarget) {
            setEditingId(null);
            onSelectElement?.(null);
          }
        }}
      >
        {ordered.map((el) => {
          const st = el.style || {};
          const isSelected = interactive && selectedElementId === el.id;
          const isEditing = interactive && editingId === el.id;
          const isOverflow =
            interactive &&
            !(el.role === 'accent' && el.x === 0 && el.y === 0) &&
            (el.x < 0 || el.y < 0 || el.x + el.width > w + 2 || el.y + el.height > h + 2);

          const wrapperStyle = {
            left: `${el.x}px`,
            top: `${el.y}px`,
            width: `${el.width}px`,
            height: `${el.height}px`,
            zIndex: el.zIndex || 1,
            opacity: el.opacity ?? 1,
            transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
          };

          const boxStyle = {
            fontFamily: st.fontFamily || theme?.bodyFont || 'Calibri, sans-serif',
            fontSize: `${st.fontSize || 16}px`,
            fontWeight: st.fontWeight || 'normal',
            fontStyle: st.fontStyle || 'normal',
            textDecoration: st.textDecoration || 'none',
            color: st.color || theme?.text || '#1C2420',
            textAlign: st.textAlign || 'left',
            lineHeight: st.lineHeight || 1.4,
            backgroundColor: st.backgroundColor || 'transparent',
            borderColor: st.borderWidth > 0 ? st.borderColor || theme?.border : 'transparent',
            borderWidth: st.borderWidth > 0 ? `${st.borderWidth}px` : '0px',
            borderStyle: st.borderWidth > 0 ? 'solid' : 'none',
            borderRadius:
              el.type === 'shape' && el.shapeType === 'circle'
                ? '50%'
                : `${st.borderRadius || 0}px`,
            padding: `${st.padding ?? 0}px`,
          };

          return (
            <div
              key={el.id}
              className={`ps-el ${isSelected ? 'is-selected' : ''} ${isOverflow ? 'is-overflow' : ''} ${
                isEditing ? 'is-editing' : ''
              }`}
              style={wrapperStyle}
              onPointerDown={(e) => startPointerInteraction(e, el, 'move')}
              onContextMenu={(e) => {
                if (!interactive || !onElementContextMenu) return;
                e.preventDefault();
                e.stopPropagation();
                onSelectElement?.(el.id);
                onElementContextMenu(e, el);
              }}
              onDoubleClick={(e) => {
                if (!interactive) return;
                e.stopPropagation();
                if (['text', 'bullets', 'table', 'shape'].includes(el.type)) {
                  onSelectElement?.(el.id);
                  setEditingId(el.id);
                }
              }}
            >
              {el.type === 'shape' && (
                <div
                  className={`ps-el-shape ps-shape-${el.shapeType || 'rectangle'}`}
                  style={boxStyle}
                >
                  {isEditing ? (
                    <textarea
                      className="ps-inline-textarea"
                      autoFocus
                      value={el.text || ''}
                      style={{
                        color: boxStyle.color,
                        fontFamily: boxStyle.fontFamily,
                        fontSize: boxStyle.fontSize,
                        fontWeight: boxStyle.fontWeight,
                        textAlign: boxStyle.textAlign,
                      }}
                      onChange={(e) => onChangeElement?.(el.id, { text: e.target.value }, false)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.stopPropagation();
                          setEditingId(null);
                          onCommitElementChange?.();
                        }
                      }}
                      onBlur={() => {
                        setEditingId(null);
                        onCommitElementChange?.();
                      }}
                    />
                  ) : (
                    el.text && <span className="ps-shape-text">{el.text}</span>
                  )}
                </div>
              )}

              {el.type === 'text' && (
                <div
                  className={`ps-el-text ${el.role === 'badge' ? 'is-badge' : ''}`}
                  style={boxStyle}
                >
                  {isEditing ? (
                    <textarea
                      className="ps-inline-textarea"
                      autoFocus
                      value={el.text || ''}
                      style={{
                        color: boxStyle.color,
                        fontFamily: boxStyle.fontFamily,
                        fontSize: boxStyle.fontSize,
                        fontWeight: boxStyle.fontWeight,
                        fontStyle: boxStyle.fontStyle,
                        textAlign: boxStyle.textAlign,
                        lineHeight: boxStyle.lineHeight,
                      }}
                      onChange={(e) => onChangeElement?.(el.id, { text: e.target.value }, false)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.stopPropagation();
                          setEditingId(null);
                          onCommitElementChange?.();
                        }
                      }}
                      onBlur={() => {
                        setEditingId(null);
                        onCommitElementChange?.();
                      }}
                    />
                  ) : (
                    <div className="ps-text-content">{el.text}</div>
                  )}
                </div>
              )}

              {el.type === 'bullets' && (
                <div className="ps-el-bullets" style={boxStyle}>
                  {isEditing ? (
                    <textarea
                      className="ps-inline-textarea"
                      autoFocus
                      aria-label="Edit bullet points, one per line"
                      value={(el.items || []).join('\n')}
                      style={{
                        color: boxStyle.color,
                        fontFamily: boxStyle.fontFamily,
                        fontSize: boxStyle.fontSize,
                        fontWeight: boxStyle.fontWeight,
                        textAlign: boxStyle.textAlign,
                        lineHeight: boxStyle.lineHeight,
                      }}
                      onChange={(e) =>
                        onChangeElement?.(
                          el.id,
                          { items: e.target.value.split('\n') },
                          false
                        )
                      }
                      onBlur={() => {
                        const cleaned = (el.items || []).map((x) => x.trim()).filter(Boolean);
                        onChangeElement?.(el.id, { items: cleaned.length ? cleaned : ['Point 1'] }, true);
                        setEditingId(null);
                      }}
                    />
                  ) : el.ordered ? (
                    <ol className="ps-bullet-list">
                      {(el.items || []).map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ol>
                  ) : (
                    <ul className="ps-bullet-list">
                      {(el.items || []).map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {el.type === 'chart' && (
                <div className="ps-el-chart" style={boxStyle}>
                  <SlideChart chart={el.chart} theme={theme} style={st} />
                </div>
              )}

              {el.type === 'table' && el.table && (
                <div className="ps-el-table" style={boxStyle}>
                  <table className="ps-table">
                    <thead>
                      <tr>
                        {(el.table.headers || []).map((hdr, cIdx) => (
                          <th
                            key={cIdx}
                            style={{
                              backgroundColor: el.table.headerBg || theme?.primary || '#234F39',
                              color: el.table.headerColor || '#FFFFFF',
                              borderColor: theme?.border || '#DCE4DC',
                            }}
                          >
                            {isEditing ? (
                              <input
                                className="ps-table-input"
                                value={hdr}
                                style={{ color: el.table.headerColor || '#FFFFFF' }}
                                onChange={(e) => {
                                  const nextHeaders = [...el.table.headers];
                                  nextHeaders[cIdx] = e.target.value;
                                  onChangeElement?.(
                                    el.id,
                                    { table: { ...el.table, headers: nextHeaders } },
                                    false
                                  );
                                }}
                                onBlur={() => onCommitElementChange?.()}
                              />
                            ) : (
                              hdr
                            )}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(el.table.rows || []).map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          style={{
                            backgroundColor:
                              el.table.striped && rIdx % 2 === 1
                                ? theme?.surface || '#F5F7F4'
                                : theme?.background || '#FFFFFF',
                          }}
                        >
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              style={{
                                color: st.color || theme?.text || '#1C2420',
                                borderColor: theme?.border || '#DCE4DC',
                              }}
                            >
                              {isEditing ? (
                                <input
                                  className="ps-table-input"
                                  value={cell}
                                  style={{ color: st.color || theme?.text || '#1C2420' }}
                                  onChange={(e) => {
                                    const nextRows = el.table.rows.map((r, ri) =>
                                      ri === rIdx ? r.map((c, ci) => (ci === cIdx ? e.target.value : c)) : r
                                    );
                                    onChangeElement?.(
                                      el.id,
                                      { table: { ...el.table, rows: nextRows } },
                                      false
                                    );
                                  }}
                                  onBlur={() => onCommitElementChange?.()}
                                />
                              ) : (
                                cell
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {el.type === 'image' && (
                <div className="ps-el-image" style={boxStyle}>
                  {el.image?.src && !el.image?.isPlaceholder ? (
                    <img
                      src={el.image.src}
                      alt={el.image.alt || 'Slide visual'}
                      className="ps-image-asset"
                      style={{ objectFit: el.image.fit || 'cover' }}
                      draggable={false}
                    />
                  ) : (
                    <div className="ps-image-placeholder">
                      <span className="ps-placeholder-badge" style={{ color: theme?.primary }}>
                        <ImageIcon size={18} />
                        Visual Suggestion
                      </span>
                      <p style={{ color: theme?.text }}>
                        {el.image?.visualPrompt || 'Upload an image to display here.'}
                      </p>
                      {el.image?.caption && (
                        <small style={{ color: theme?.mutedText }}>{el.image.caption}</small>
                      )}
                      {interactive && onUploadElementImage && (
                        <button
                          type="button"
                          className="ps-placeholder-upload-btn"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onUploadElementImage(el.id);
                          }}
                        >
                          <Upload size={13} />
                          Upload image
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {isSelected && !isEditing && (
                <>
                  {RESIZE_HANDLES.map((handle) => (
                    <span
                      key={handle}
                      className={`ps-resize-handle ps-handle-${handle}`}
                      onPointerDown={(e) => startPointerInteraction(e, el, 'resize', handle)}
                    />
                  ))}
                </>
              )}
            </div>
          );
        })}

        {interactive && guides.v !== null && (
          <div className="ps-snap-guide is-vertical" style={{ left: `${guides.v}px` }} />
        )}
        {interactive && guides.h !== null && (
          <div className="ps-snap-guide is-horizontal" style={{ top: `${guides.h}px` }} />
        )}
        {interactive && hud && (
          <div className="ps-drag-hud" style={{ left: `${hud.x}px`, top: `${hud.y}px` }}>
            {hud.text}
          </div>
        )}

        {showSlideNumber && typeof slideNumber === 'number' && (
          <div
            className="ps-slide-number-badge"
            style={{ color: theme?.mutedText || '#64726A' }}
          >
            {slideNumber}
          </div>
        )}
      </div>
    </div>
  );
}
