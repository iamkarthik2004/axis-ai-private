import React from 'react';
import { Presentation } from 'lucide-react';

/**
 * Decorative floating multi-slide presentation illustration for the Presentation AI Home hero.
 * Lightweight inline SVG + CSS; zero external image URLs; strictly non-interactive.
 */
export default function HeroIllustration() {
  return (
    <div className="ph-illustration" aria-hidden="true">
      {/* Ambient emerald-mint glow */}
      <div className="ph-illust-glow" />

      {/* Back-left angled slide card */}
      <div className="ph-slide-card ph-slide-back-left">
        <div className="ph-mini-top-bar">
          <span className="ph-dot-em" />
          <span className="ph-dot-soft" />
          <span className="ph-dot-soft" />
        </div>
        <div className="ph-mini-heading-line" />
        <div className="ph-mini-sub-line" />
        <svg viewBox="0 0 180 78" className="ph-mini-chart-svg">
          <defs>
            <linearGradient id="phBackWave" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#08783E" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#91BBA5" stopOpacity="0.06" />
            </linearGradient>
          </defs>
          <path d="M0 58 Q45 30 95 44 T180 24 L180 78 L0 78 Z" fill="url(#phBackWave)" />
          <rect x="16" y="42" width="16" height="26" rx="3" fill="#BFE2CE" />
          <rect x="42" y="30" width="16" height="38" rx="3" fill="#6BB089" />
          <rect x="68" y="20" width="16" height="48" rx="3" fill="#08783E" />
          <rect x="94" y="34" width="16" height="34" rx="3" fill="#91BBA5" />
          <rect x="120" y="14" width="16" height="54" rx="3" fill="#064B35" />
        </svg>
      </div>

      {/* Back-right angled slide card */}
      <div className="ph-slide-card ph-slide-back-right">
        <svg viewBox="0 0 200 120" className="ph-back-right-svg" preserveAspectRatio="none">
          <defs>
            <linearGradient id="phRightWaveA" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#08783E" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#E6F5EC" stopOpacity="0.7" />
            </linearGradient>
          </defs>
          <path d="M0 24 Q70 0 130 34 T200 18 L200 120 L0 120 Z" fill="url(#phRightWaveA)" />
          <rect x="18" y="18" width="66" height="8" rx="4" fill="#064B35" opacity="0.24" />
          <rect x="18" y="33" width="46" height="5" rx="2.5" fill="#64736D" opacity="0.22" />
          <rect x="18" y="54" width="72" height="46" rx="7" fill="#FFFFFF" opacity="0.88" />
          <rect x="102" y="54" width="80" height="46" rx="7" fill="#FFFFFF" opacity="0.88" />
          <rect x="28" y="66" width="38" height="6" rx="3" fill="#08783E" opacity="0.55" />
          <rect x="28" y="78" width="50" height="4" rx="2" fill="#91BBA5" opacity="0.6" />
          <rect x="112" y="66" width="46" height="6" rx="3" fill="#064B35" opacity="0.45" />
          <rect x="112" y="78" width="56" height="4" rx="2" fill="#91BBA5" opacity="0.6" />
        </svg>
      </div>

      {/* Foreground main hero presentation slide */}
      <div className="ph-slide-card ph-slide-front">
        {/* Background layered waves & abstract architectural glass geometry */}
        <svg viewBox="0 0 360 216" className="ph-front-art-svg" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="phHeroGrad1" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E6F5EC" />
              <stop offset="55%" stopColor="#B8E0C9" />
              <stop offset="100%" stopColor="#08783E" />
            </linearGradient>
            <linearGradient id="phHeroGrad2" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#064B35" stopOpacity="0.92" />
              <stop offset="60%" stopColor="#08783E" stopOpacity="0.78" />
              <stop offset="100%" stopColor="#5AA97F" stopOpacity="0.55" />
            </linearGradient>
            <linearGradient id="phHeroArch" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#D7EFE0" stopOpacity="0.35" />
            </linearGradient>
            <linearGradient id="phHeroWaveSoft" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#E6F5EC" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#C8E5D4" stopOpacity="0.35" />
            </linearGradient>
          </defs>

          {/* Soft organic wave across bottom */}
          <path
            d="M0 156 C78 134, 146 184, 224 152 C278 130, 320 112, 360 124 L360 216 L0 216 Z"
            fill="url(#phHeroWaveSoft)"
          />

          {/* Right-side emerald architectural backdrop */}
          <path
            d="M196 0 L360 0 L360 216 L168 216 C192 162, 184 96, 196 0 Z"
            fill="url(#phHeroGrad1)"
            opacity="0.52"
          />

          {/* Layered abstract architectural towers / curved facade */}
          <path
            d="M224 216 L224 72 C224 44, 250 28, 276 28 L312 28 L312 216 Z"
            fill="url(#phHeroGrad2)"
          />
          <path
            d="M266 216 L266 96 C266 68, 290 52, 318 52 L360 52 L360 216 Z"
            fill="#064B35"
            opacity="0.72"
          />
          {/* Subtle architectural window ribs */}
          <g stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="1.2">
            <line x1="242" y1="54" x2="242" y2="196" />
            <line x1="256" y1="46" x2="256" y2="196" />
            <line x1="286" y1="74" x2="286" y2="196" />
            <line x1="302" y1="68" x2="302" y2="196" />
            <line x1="318" y1="68" x2="318" y2="196" />
            <line x1="334" y1="68" x2="334" y2="196" />
          </g>

          {/* Translucent foreground curved wave ribbon */}
          <path
            d="M152 216 C198 176, 258 148, 360 142 L360 216 Z"
            fill="url(#phHeroArch)"
          />
          <path
            d="M0 194 C94 176, 186 204, 286 174 C318 164, 342 158, 360 160 L360 216 L0 216 Z"
            fill="#08783E"
            opacity="0.14"
          />
        </svg>

        {/* Foreground slide typography */}
        <div className="ph-front-copy">
          <div className="ph-front-brand">
            <span className="ph-front-brand-dot" />
            <span>AXIS AI</span>
          </div>
          <div className="ph-front-title">
            Modern
            <br />
            Presentation
          </div>
          <div className="ph-front-subtitle">From Ideas to Impact</div>

          <div className="ph-front-footer-bars">
            <span className="is-accent" />
            <span />
            <span />
          </div>
        </div>
      </div>

      {/* Floating miniature presentation icon badge */}
      <div className="ph-floating-badge">
        <Presentation size={17} strokeWidth={2} />
      </div>

      {/* Decorative emerald sparkles */}
      <svg className="ph-illust-spark ph-spark-1" viewBox="0 0 24 24" fill="none">
        <path
          d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"
          fill="#08783E"
        />
      </svg>
      <svg className="ph-illust-spark ph-spark-2" viewBox="0 0 24 24" fill="none">
        <path
          d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z"
          fill="#62A882"
        />
      </svg>
      <svg className="ph-illust-spark ph-spark-3" viewBox="0 0 24 24" fill="none">
        <path
          d="M12 3L13.8 10.2L21 12L13.8 13.8L12 21L10.2 13.8L3 12L10.2 10.2L12 3Z"
          fill="#064B35"
          opacity="0.65"
        />
      </svg>
    </div>
  );
}
