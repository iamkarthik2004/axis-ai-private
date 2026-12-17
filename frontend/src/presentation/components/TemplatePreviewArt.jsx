import React from 'react';

/**
 * High-craft realistic SVG presentation previews for each starter template card.
 * Consistent with each template's real presentation theme; zero generic skeleton placeholders.
 */
export default function TemplatePreviewArt({ templateId }) {
  if (templateId === 'executive_business') {
    return (
      <svg viewBox="0 0 320 180" className="ph-tpl-art-svg" aria-hidden="true">
        <defs>
          <linearGradient id="tplExecWave" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1B365D" />
            <stop offset="100%" stopColor="#08783E" />
          </linearGradient>
          <linearGradient id="tplExecTint" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E6F5EC" />
            <stop offset="100%" stopColor="#EDF2F9" />
          </linearGradient>
        </defs>
        <rect width="320" height="180" fill="#FFFFFF" />
        <path d="M188 0 L320 0 L320 180 L164 180 C180 120 176 62 188 0 Z" fill="url(#tplExecTint)" />
        <path d="M210 180 C226 118 264 90 320 82 L320 180 Z" fill="url(#tplExecWave)" opacity="0.88" />
        <path d="M174 180 C216 146 266 132 320 132 L320 180 Z" fill="#FFFFFF" opacity="0.22" />

        {/* Left executive text */}
        <rect x="20" y="22" width="28" height="3.5" rx="1.75" fill="#08783E" />
        <text x="20" y="46" fontFamily="Inter, Arial, sans-serif" fontSize="13.5" fontWeight="700" fill="#101820">
          Executive
        </text>
        <text x="20" y="63" fontFamily="Inter, Arial, sans-serif" fontSize="13.5" fontWeight="700" fill="#1B365D">
          Strategy Deck
        </text>
        <text x="20" y="79" fontFamily="Inter, Arial, sans-serif" fontSize="7.5" fill="#64736D">
          Q4 Growth &amp; Roadmap
        </text>

        {/* Crisp mini KPI chart card */}
        <rect x="20" y="96" width="126" height="62" rx="7" fill="#F6F9F7" stroke="#DCE8E1" strokeWidth="1" />
        <rect x="30" y="106" width="44" height="4.5" rx="2" fill="#1B365D" opacity="0.35" />
        <rect x="32" y="136" width="14" height="14" rx="2" fill="#B7D7C5" />
        <rect x="52" y="128" width="14" height="22" rx="2" fill="#5D9E7A" />
        <rect x="72" y="120" width="14" height="30" rx="2" fill="#08783E" />
        <rect x="92" y="114" width="14" height="36" rx="2" fill="#1B365D" />
        <rect x="112" y="124" width="14" height="26" rx="2" fill="#3B5B8A" />

        {/* Right architectural accent badge (positioned clear of top-right category pill) */}
        <rect x="234" y="54" width="66" height="40" rx="6" fill="#FFFFFF" opacity="0.94" />
        <text x="244" y="72" fontFamily="Inter, Arial, sans-serif" fontSize="12" fontWeight="700" fill="#08783E">
          +28%
        </text>
        <text x="244" y="85" fontFamily="Inter, Arial, sans-serif" fontSize="7" fill="#64736D">
          Target Efficiency
        </text>
      </svg>
    );
  }

  if (templateId === 'project_review') {
    return (
      <svg viewBox="0 0 320 180" className="ph-tpl-art-svg" aria-hidden="true">
        <defs>
          <linearGradient id="tplProjWave" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#064B35" />
            <stop offset="100%" stopColor="#08783E" />
          </linearGradient>
        </defs>
        <rect width="320" height="180" fill="#F8FAF8" />
        <path d="M0 132 C84 108 176 164 320 118 L320 180 L0 180 Z" fill="#E6F5EC" />
        <path d="M0 156 C106 138 214 176 320 144 L320 180 L0 180 Z" fill="#C8E5D4" opacity="0.65" />

        {/* Left dark emerald vertical accent */}
        <rect x="0" y="0" width="8" height="180" fill="url(#tplProjWave)" />

        <text x="24" y="34" fontFamily="Inter, Arial, sans-serif" fontSize="8" fontWeight="700" fill="#08783E" letterSpacing="1">
          PROJECT PROPOSAL
        </text>
        <text x="24" y="54" fontFamily="Inter, Arial, sans-serif" fontSize="14" fontWeight="700" fill="#101820">
          Milestone &amp; Delivery Plan
        </text>

        {/* Three milestone cards */}
        <line x1="56" y1="86" x2="264" y2="86" stroke="#91BBA5" strokeWidth="1.5" strokeDasharray="3 3" />
        {[
          { x: 24, num: '01', label: 'Discovery', fill: '#064B35' },
          { x: 118, num: '02', label: 'Execution', fill: '#08783E' },
          { x: 212, num: '03', label: 'Delivery', fill: '#3B7049' },
        ].map((step) => (
          <g key={step.num}>
            <rect x={step.x} y="74" width="32" height="16" rx="8" fill={step.fill} />
            <text x={step.x + 16} y="85" textAnchor="middle" fontFamily="Inter, Arial, sans-serif" fontSize="8" fontWeight="700" fill="#FFFFFF">
              {step.num}
            </text>
            <rect x={step.x} y="98" width="84" height="54" rx="7" fill="#FFFFFF" stroke="#D5E4DB" strokeWidth="1" />
            <text x={step.x + 9} y="116" fontFamily="Inter, Arial, sans-serif" fontSize="9" fontWeight="700" fill="#101820">
              {step.label}
            </text>
            <rect x={step.x + 9} y="124" width="54" height="3.5" rx="1.75" fill="#91BBA5" opacity="0.65" />
            <rect x={step.x + 9} y="133" width="42" height="3.5" rx="1.75" fill="#C8E5D4" />
          </g>
        ))}
      </svg>
    );
  }

  if (templateId === 'academic_lecture') {
    return (
      <svg viewBox="0 0 320 180" className="ph-tpl-art-svg" aria-hidden="true">
        <rect width="320" height="180" fill="#FAF9F6" />
        {/* Warm geometric editorial shapes */}
        <path d="M214 0 L320 0 L320 180 L236 180 C222 122 208 64 214 0 Z" fill="#EFECE4" />
        <circle cx="274" cy="64" r="34" fill="#7A2E3A" opacity="0.14" />
        <path d="M236 180 C252 132 280 110 320 104 L320 180 Z" fill="#2C3E50" opacity="0.86" />

        {/* Editorial serif header */}
        <rect x="22" y="24" width="36" height="3" rx="1.5" fill="#7A2E3A" />
        <text x="22" y="48" fontFamily="Georgia, serif" fontSize="15" fontWeight="700" fill="#1F2933">
          Academic Seminar
        </text>
        <text x="22" y="65" fontFamily="Georgia, serif" fontSize="12" fontStyle="italic" fill="#7A2E3A">
          Methodology &amp; Findings
        </text>

        {/* Two structured research cards */}
        <rect x="22" y="82" width="176" height="72" rx="7" fill="#FFFFFF" stroke="#DFDBD2" strokeWidth="1" />
        <rect x="34" y="96" width="62" height="5" rx="2.5" fill="#2C3E50" opacity="0.7" />
        <rect x="34" y="108" width="144" height="3.5" rx="1.75" fill="#9AA5B1" opacity="0.55" />
        <rect x="34" y="118" width="128" height="3.5" rx="1.75" fill="#9AA5B1" opacity="0.55" />
        <rect x="34" y="132" width="76" height="10" rx="5" fill="#F1EFEA" />
        <text x="42" y="140" fontFamily="Inter, Arial, sans-serif" fontSize="6.8" fontWeight="600" fill="#7A2E3A">
          Literature Review
        </text>

        {/* Right callout badge */}
        <rect x="242" y="44" width="58" height="44" rx="6" fill="#FFFFFF" stroke="#DFDBD2" strokeWidth="1" />
        <text x="252" y="63" fontFamily="Georgia, serif" fontSize="11" fontWeight="700" fill="#2C3E50">
          Sec. 01
        </text>
        <text x="252" y="76" fontFamily="Inter, Arial, sans-serif" fontSize="6.8" fill="#5F6C7B">
          Peer Study
        </text>
      </svg>
    );
  }

  // technical_brief
  return (
    <svg viewBox="0 0 320 180" className="ph-tpl-art-svg" aria-hidden="true">
      <defs>
        <linearGradient id="tplTechBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#132924" />
        </linearGradient>
        <linearGradient id="tplTechWave" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0.14" />
        </linearGradient>
      </defs>
      <rect width="320" height="180" fill="url(#tplTechBg)" />
      <path d="M0 132 C90 100 184 156 320 112 L320 180 L0 180 Z" fill="url(#tplTechWave)" />

      {/* Subtle blueprint grid */}
      <g stroke="#334155" strokeWidth="0.5" opacity="0.4">
        <line x1="0" y1="45" x2="320" y2="45" />
        <line x1="0" y1="90" x2="320" y2="90" />
        <line x1="0" y1="135" x2="320" y2="135" />
        <line x1="80" y1="0" x2="80" y2="180" />
        <line x1="160" y1="0" x2="160" y2="180" />
        <line x1="240" y1="0" x2="240" y2="180" />
      </g>

      <rect x="22" y="22" width="26" height="3" rx="1.5" fill="#2DD4BF" />
      <text x="22" y="42" fontFamily="Trebuchet MS, Inter, sans-serif" fontSize="13.5" fontWeight="700" fill="#F1F5F9">
        System Architecture
      </text>
      <text x="22" y="57" fontFamily="Inter, Arial, sans-serif" fontSize="7.5" fill="#94A3B8">
        Pipeline &amp; Performance Overview
      </text>

      {/* Node architecture diagram */}
      <line x1="88" y1="106" x2="124" y2="106" stroke="#38BDF8" strokeWidth="1.5" />
      <line x1="196" y1="106" x2="232" y2="106" stroke="#2DD4BF" strokeWidth="1.5" />

      <rect x="22" y="84" width="66" height="44" rx="7" fill="#1E293B" stroke="#38BDF8" strokeWidth="1" />
      <text x="55" y="104" textAnchor="middle" fontFamily="Inter, Arial, sans-serif" fontSize="8" fontWeight="700" fill="#38BDF8">
        Ingest
      </text>
      <text x="55" y="117" textAnchor="middle" fontFamily="Inter, Arial, sans-serif" fontSize="6.5" fill="#94A3B8">
        API Layer
      </text>

      <rect x="124" y="84" width="72" height="44" rx="7" fill="#163029" stroke="#2DD4BF" strokeWidth="1.2" />
      <text x="160" y="104" textAnchor="middle" fontFamily="Inter, Arial, sans-serif" fontSize="8" fontWeight="700" fill="#2DD4BF">
        Core Engine
      </text>
      <text x="160" y="117" textAnchor="middle" fontFamily="Inter, Arial, sans-serif" fontSize="6.5" fill="#CBD5E1">
        Processing
      </text>

      <rect x="232" y="84" width="66" height="44" rx="7" fill="#1E293B" stroke="#818CF8" strokeWidth="1" />
      <text x="265" y="104" textAnchor="middle" fontFamily="Inter, Arial, sans-serif" fontSize="8" fontWeight="700" fill="#A5B4FC">
        Output
      </text>
      <text x="265" y="117" textAnchor="middle" fontFamily="Inter, Arial, sans-serif" fontSize="6.5" fill="#94A3B8">
        Analytics
      </text>
    </svg>
  );
}
