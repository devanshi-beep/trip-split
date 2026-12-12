import React from 'react';

/**
 * Custom flat-vector editorial illustrations matching the two Pinterest references:
 * - Mountains: Cozy cabin + pine silhouettes + golden sun + snow peaks (Ref #2 center)
 * - Forests: Rolling pastel hills + village cottages + warm peach trees (Ref #2 left)
 * - Coastal: Illustrated island map with dashed travel route & pins (Ref #2 right)
 * - Heritage: Terracotta domes + glowing sun + pine silhouettes (Ref #1)
 */
export function TripArtwork({ variant = 'mountains', className = '', height = 180 }) {
  if (variant === 'forests') {
    return (
      <svg
        viewBox="0 0 360 200"
        className={className}
        style={{ width: '100%', height, display: 'block' }}
        aria-hidden="true"
      >
        <rect width="360" height="200" fill="#13243B" />
        <circle cx="290" cy="48" r="24" fill="#F4C16D" />
        <path d="M0 135 Q90 85 185 128 T360 112 L360 200 L0 200 Z" fill="#1E3A5F" />
        <path d="M0 155 Q120 118 230 150 T360 138 L360 200 L0 200 Z" fill="#2A4D75" />
        {/* Cottages */}
        <rect x="235" y="122" width="48" height="36" rx="4" fill="#19283E" />
        <polygon points="229,124 259,98 289,124" fill="#0F1B2E" />
        <rect x="252" y="138" width="12" height="20" rx="2" fill="#F08A55" />
        {/* Warm pine silhouettes */}
        <ellipse cx="64" cy="128" rx="14" ry="22" fill="#F08A55" opacity="0.88" />
        <rect x="62" y="148" width="4" height="16" fill="#7DD3FC" />
        <ellipse cx="102" cy="136" rx="11" ry="18" fill="#F6AD7B" opacity="0.9" />
        <rect x="100" y="152" width="4" height="14" fill="#7DD3FC" />
        <polygon points="154,104 136,158 172,158" fill="#23496D" />
        <polygon points="182,114 168,158 196,158" fill="#325F8A" />
        {/* Winding path */}
        <path
          d="M110 200 Q155 172 205 184 T275 200"
          fill="none"
          stroke="#7DD3FC"
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.6"
        />
      </svg>
    );
  }

  if (variant === 'coastal') {
    return (
      <svg
        viewBox="0 0 360 200"
        className={className}
        style={{ width: '100%', height, display: 'block' }}
        aria-hidden="true"
      >
        <rect width="360" height="200" fill="#12233B" />
        {/* Soft water ripples */}
        <circle cx="180" cy="105" r="88" fill="#1E3A5F" opacity="0.65" />
        {/* Island shape */}
        <path
          d="M84 84 Q102 44 166 42 Q234 40 264 78 Q296 122 252 158 Q194 176 126 164 Q64 146 84 84 Z"
          fill="#26476B"
          stroke="#7DD3FC"
          strokeWidth="2"
        />
        {/* Dashed travel route */}
        <path
          d="M126 112 Q165 72 214 96 T230 138"
          fill="none"
          stroke="#F08A55"
          strokeWidth="2.5"
          strokeDasharray="5 5"
          strokeLinecap="round"
        />
        {/* Pin markers */}
        <circle cx="126" cy="112" r="9" fill="#FFFFFF" stroke="#142926" strokeWidth="2" />
        <circle cx="126" cy="112" r="3.5" fill="#D96B43" />
        <circle cx="182" cy="84" r="9" fill="#FFFFFF" stroke="#142926" strokeWidth="2" />
        <circle cx="182" cy="84" r="3.5" fill="#2A7B62" />
        <circle cx="230" cy="138" r="9" fill="#FFFFFF" stroke="#142926" strokeWidth="2" />
        <circle cx="230" cy="138" r="3.5" fill="#E5A93B" />
        {/* Tiny coastal cottages */}
        <rect x="148" y="122" width="16" height="12" rx="2" fill="#FFF9F5" />
        <polygon points="145,122 156,113 167,122" fill="#D96B43" />
        <rect x="206" y="64" width="16" height="12" rx="2" fill="#FFF9F5" />
        <polygon points="203,64 214,55 225,64" fill="#142926" />
      </svg>
    );
  }

  if (variant === 'heritage') {
    return (
      <svg
        viewBox="0 0 360 200"
        className={className}
        style={{ width: '100%', height, display: 'block' }}
        aria-hidden="true"
      >
        <rect width="360" height="200" fill="#18223C" />
        <circle cx="185" cy="68" r="38" fill="#F4C16D" opacity="0.28" />
        <circle cx="185" cy="68" r="24" fill="#F08A55" />
        {/* Distant hills */}
        <path d="M0 140 Q95 92 195 126 T360 118 L360 200 L0 200 Z" fill="#283558" />
        <path d="M0 160 Q140 132 260 156 T360 144 L360 200 L0 200 Z" fill="#1C2D4B" opacity="0.94" />
        {/* Haveli domes silhouette */}
        <rect x="115" y="116" width="130" height="54" rx="4" fill="#FFF7F2" />
        <path d="M132 116 Q148 88 164 116 Z" fill="#2A403D" />
        <path d="M164 116 Q180 78 196 116 Z" fill="#D96B43" />
        <path d="M196 116 Q212 88 228 116 Z" fill="#2A403D" />
        {/* Arches */}
        <path d="M138 170 L138 144 Q148 134 158 144 L158 170 Z" fill="#F9E3DE" />
        <path d="M170 170 L170 140 Q180 128 190 140 L190 170 Z" fill="#1E293B" />
        <path d="M202 170 L202 144 Q212 134 222 144 L222 170 Z" fill="#F9E3DE" />
        {/* Lake shimmer */}
        <rect x="0" y="168" width="360" height="32" fill="#8FA8B8" opacity="0.55" />
        <line x1="90" y1="182" x2="155" y2="182" stroke="#FFF9F5" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="205" y1="188" x2="270" y2="188" stroke="#FFF9F5" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  // Default: 'mountains' (inspired directly by Pinterest Ref #2 center Lapland cabin card)
  return (
    <svg
      viewBox="0 0 360 200"
      className={className}
      style={{ width: '100%', height, display: 'block' }}
      aria-hidden="true"
    >
      <rect width="360" height="200" fill="#142138" />
      {/* Dusk moon */}
      <circle cx="182" cy="52" r="32" fill="#F4C16D" />
      {/* Layered twilight mountain peaks */}
      <polygon points="0,132 58,74 128,132" fill="#233757" />
      <polygon points="88,132 162,64 242,132" fill="#1D2F4C" />
      <polygon points="196,132 282,66 360,126 360,132" fill="#2A4266" />
      {/* Moonlit water/valley foreground */}
      <path d="M0 132 Q110 116 215 130 T360 124 L360 200 L0 200 Z" fill="#162844" />
      {/* Cabin (center-left) */}
      <rect x="38" y="114" width="66" height="40" rx="3" fill="#27323F" />
      <polygon points="30,116 71,92 112,116" fill="#18212C" />
      <rect x="52" y="128" width="16" height="14" rx="2" fill="#FCEAD7" />
      <rect x="76" y="128" width="14" height="26" rx="2" fill="#D96B43" />
      {/* Pine trees */}
      <polygon points="154,104 134,166 174,166" fill="#6F8B9C" />
      <polygon points="204,114 186,174 222,174" fill="#9BBAA8" />
      <polygon points="248,96 226,164 270,164" fill="#678191" />
      <polygon points="292,110 272,174 312,174" fill="#89A99A" />
      <polygon points="334,120 318,170 350,170" fill="#5D7484" />
    </svg>
  );
}

export function EmptyJournalIllustration() {
  return (
    <svg
      viewBox="0 0 220 140"
      style={{ width: 200, height: 128, display: 'block', margin: '0 auto' }}
      aria-hidden="true"
    >
        <circle cx="110" cy="70" r="56" fill="#233B57" opacity="0.9" />
        <circle cx="145" cy="42" r="14" fill="#F2B679" />
        <path d="M38 104 Q88 64 136 96 T186 92 L186 116 L38 116 Z" fill="#1C3147" />
        <polygon points="78,68 62,108 94,108" fill="#2E5170" />
        <polygon points="104,76 91,108 117,108" fill="#3D678C" />
        <rect x="130" y="84" width="28" height="20" rx="3" fill="#19283E" stroke="#8FB8E0" strokeWidth="1" />
        <polygon points="126,85 144,70 162,85" fill="#E88B58" />
        <path
          d="M52 122 Q110 112 168 122"
          fill="none"
          stroke="#8FB8E0"
          strokeWidth="2"
          strokeDasharray="4 5"
          strokeLinecap="round"
          opacity="0.55"
        />
    </svg>
  );
}

export function RouteConnector({ fromLabel, toLabel }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        minWidth: 0,
      }}
    >
      <span
        style={{
          fontSize: '0.84rem',
          fontWeight: 600,
          color: 'var(--ink-primary)',
          whiteSpace: 'nowrap',
        }}
      >
        {fromLabel}
      </span>
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          minWidth: 48,
        }}
      >
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: 'var(--accent-slate-deep)',
            flexShrink: 0,
          }}
        />
        <span
          style={{
            flex: 1,
            borderTop: '2px dashed rgba(143, 184, 224, 0.36)',
            margin: '0 4px',
          }}
        />
        <span
          style={{
            width: 9,
            height: 9,
            borderRadius: '50%',
            background: 'var(--accent-terracotta)',
            flexShrink: 0,
          }}
        />
      </div>
      <span
        style={{
          fontSize: '0.84rem',
          fontWeight: 700,
          color: 'var(--accent-terracotta)',
          whiteSpace: 'nowrap',
        }}
      >
        {toLabel}
      </span>
    </div>
  );
}
