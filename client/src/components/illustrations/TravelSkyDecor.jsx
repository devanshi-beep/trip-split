import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Editorial, reduced-motion-safe decorative travel illustrations:
 * - Animated airplane gliding along a dotted flight path
 * - Subtle drifting clouds
 * - Floating hot-air balloons
 * - Clean suitcase & passport vector motifs
 * All strictly decorative (aria-hidden) so text & buttons remain crisp.
 */

export function AnimatedFlightHeroOverlay() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 1,
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    >
      {/* Subtle Dusk Moon Glow & Starlight Hints */}
      <div
        style={{
          position: 'absolute',
          top: '10%',
          right: '18%',
          width: 240,
          height: 240,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(244, 193, 109, 0.22) 0%, rgba(240, 138, 85, 0.06) 45%, transparent 72%)',
          filter: 'blur(6px)',
        }}
      />

      {/* Subtle Drifting Clouds */}
      <motion.svg
        viewBox="0 0 240 90"
        initial={false}
        animate={shouldReduceMotion ? {} : { x: [0, 36, 0], y: [0, -6, 0] }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          position: 'absolute',
          top: '13%',
          left: '6%',
          width: 190,
          opacity: 0.14,
        }}
      >
        <path
          d="M36 68 H194 C210 68 220 57 220 45 C220 33 210 24 196 24 C192 10 176 2 158 2 C142 2 128 10 122 22 C115 17 105 14 94 14 C72 14 55 29 53 47 C42 47 32 55 32 63 C32 66 34 68 36 68 Z"
          fill="#FFFFFF"
        />
      </motion.svg>

      <motion.svg
        viewBox="0 0 220 84"
        initial={false}
        animate={shouldReduceMotion ? {} : { x: [0, -32, 0], y: [0, 7, 0] }}
        transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          position: 'absolute',
          top: '22%',
          right: '8%',
          width: 168,
          opacity: 0.12,
        }}
      >
        <path
          d="M28 62 H182 C197 62 206 53 206 42 C206 31 196 22 183 22 C178 10 164 4 148 4 C133 4 120 11 114 21 C106 16 96 14 86 14 C67 14 51 28 49 44 C38 44 26 50 26 58 C26 60 27 62 28 62 Z"
          fill="#FBF4EF"
        />
      </motion.svg>

      {/* Curved Dotted Flight Path Across Upper Hero */}
      <svg
        viewBox="0 0 1200 320"
        preserveAspectRatio="none"
        style={{
          position: 'absolute',
          top: '8%',
          left: 0,
          width: '100%',
          height: 240,
          opacity: 0.34,
        }}
      >
        <path
          d="M -40 240 C 260 110, 580 40, 1240 160"
          fill="none"
          stroke="#FCEAD7"
          strokeWidth="2.2"
          strokeDasharray="7 9"
          strokeLinecap="round"
          className={shouldReduceMotion ? '' : 'flight-dash'}
        />
      </svg>

      {/* Animated Airplane Gliding Across Sky */}
      <motion.div
        initial={false}
        animate={
          shouldReduceMotion
            ? { opacity: 0.72 }
            : {
                x: ['-12vw', '104vw'],
                y: [110, 32, 74],
                rotate: [-8, -2, 6],
                opacity: [0, 0.9, 0.9, 0],
              }
        }
        transition={{
          duration: 19,
          repeat: Infinity,
          ease: 'linear',
        }}
        style={{
          position: 'absolute',
          top: '12%',
          left: 0,
        }}
      >
        <svg viewBox="0 0 64 40" style={{ width: 52, height: 34 }}>
          <path
            d="M4 22 L24 18 L40 6 L45 8 L36 19 L54 17 L60 12 L63 14 L57 21 L62 24 L59 27 L52 24 L35 26 L44 35 L39 37 L23 25 L6 25 Z"
            fill="#FFF7F0"
            opacity="0.92"
          />
          <circle cx="29" cy="21" r="2" fill="#D96B43" />
        </svg>
      </motion.div>

      {/* Floating Hot-Air Balloon (Left Distant Accent) */}
      <motion.div
        initial={false}
        animate={shouldReduceMotion ? {} : { y: [0, -14, 0], x: [0, 6, 0] }}
        transition={{ duration: 7.5, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          position: 'absolute',
          bottom: '18%',
          left: '4%',
          opacity: 0.45,
        }}
      >
        <HotAirBalloonSvg size={54} primary="#D96B43" secondary="#FCEAD7" />
      </motion.div>

      {/* Floating Hot-Air Balloon (Right Upper Accent) */}
      <motion.div
        initial={false}
        animate={shouldReduceMotion ? {} : { y: [0, 12, 0], x: [0, -5, 0] }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          position: 'absolute',
          top: '20%',
          right: '4%',
          opacity: 0.36,
        }}
      >
        <HotAirBalloonSvg size={42} primary="#8BB8AC" secondary="#F4EDE8" />
      </motion.div>
    </div>
  );
}

export function HotAirBalloonSvg({ size = 48, primary = '#D96B43', secondary = '#FCEAD7' }) {
  return (
    <svg viewBox="0 0 64 84" style={{ width: size, height: Math.round(size * 1.3), display: 'block' }}>
      <path
        d="M32 4 C14 4 6 18 6 33 C6 48 20 56 26 62 L38 62 C44 56 58 48 58 33 C58 18 50 4 32 4 Z"
        fill={primary}
      />
      <path
        d="M32 4 C23 12 20 22 20 33 C20 45 25 54 28 62 L36 62 C39 54 44 45 44 33 C44 22 41 12 32 4 Z"
        fill={secondary}
        opacity="0.88"
      />
      <line x1="27" y1="62" x2="29" y2="70" stroke="#FBF4EF" strokeWidth="1.6" />
      <line x1="37" y1="62" x2="35" y2="70" stroke="#FBF4EF" strokeWidth="1.6" />
      <rect x="26" y="70" width="12" height="9" rx="2.5" fill="#1D4ED8" stroke="#F6AD7B" strokeWidth="1.2" />
    </svg>
  );
}

export function EditorialSuitcaseSvg({ size = 56 }) {
  return (
    <svg viewBox="0 0 72 64" style={{ width: size, height: Math.round(size * 0.88), display: 'block' }} aria-hidden="true">
      <rect x="25" y="7" width="22" height="10" rx="4" fill="none" stroke="#93C5FD" strokeWidth="2.8" />
      <rect x="10" y="16" width="52" height="38" rx="9" fill="#1E3A5F" stroke="#7DD3FC" strokeWidth="2.2" />
      <rect x="21" y="16" width="6" height="38" fill="#F08A55" />
      <rect x="45" y="16" width="6" height="38" fill="#F08A55" />
      <circle cx="20" cy="56" r="3.5" fill="#7DD3FC" />
      <circle cx="52" cy="56" r="3.5" fill="#7DD3FC" />
      <rect x="31" y="29" width="10" height="7" rx="2" fill="#0F192B" stroke="#F4C16D" strokeWidth="1.5" />
    </svg>
  );
}

export function EditorialPassportSvg({ size = 56 }) {
  return (
    <svg viewBox="0 0 64 68" style={{ width: size, height: Math.round(size * 1.06), display: 'block' }} aria-hidden="true">
      <rect x="15" y="6" width="38" height="52" rx="6" fill="#7DD3FC" stroke="#1E3A5F" strokeWidth="2" transform="rotate(-6 34 32)" />
      <rect x="12" y="10" width="38" height="52" rx="6" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="1.8" />
      <circle cx="31" cy="31" r="9.5" fill="none" stroke="#F4C16D" strokeWidth="1.8" />
      <ellipse cx="31" cy="31" rx="4.5" ry="9.5" fill="none" stroke="#F4C16D" strokeWidth="1.4" />
      <line x1="21.5" y1="31" x2="40.5" y2="31" stroke="#F4C16D" strokeWidth="1.4" />
      <line x1="22" y1="47" x2="40" y2="47" stroke="#F08A55" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function FlightDividerLine() {
  const shouldReduceMotion = useReducedMotion();
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'relative',
        height: 36,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <svg viewBox="0 0 800 36" style={{ width: '100%', maxWidth: 760, height: 36 }}>
        <path
          d="M 10 22 Q 200 4 400 18 T 790 14"
          fill="none"
          stroke="rgba(125, 211, 252, 0.36)"
          strokeWidth="2"
          strokeDasharray="6 7"
          strokeLinecap="round"
          className={shouldReduceMotion ? '' : 'flight-dash'}
        />
        <circle cx="14" cy="21" r="4" fill="#60A5FA" />
        <circle cx="786" cy="14" r="4.5" fill="#F08A55" />
      </svg>
    </div>
  );
}
