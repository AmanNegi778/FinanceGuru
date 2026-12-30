import React from 'react';

const MONEY_GLYPHS = [
  { text: '₹', x: '6%', y: '18%', size: 'text-5xl', rotate: '-12deg', delay: '0s', dur: '16s', opacity: 0.07 },
  { text: '₹500', x: '18%', y: '74%', size: 'text-lg font-mono tracking-widest', rotate: '8deg', delay: '-4s', dur: '20s', opacity: 0.055 },
  { text: '₹', x: '38%', y: '12%', size: 'text-4xl', rotate: '14deg', delay: '-7s', dur: '18s', opacity: 0.06 },
  { text: '₹', x: '52%', y: '82%', size: 'text-6xl', rotate: '-8deg', delay: '-2s', dur: '22s', opacity: 0.05 },
  { text: '₹2000', x: '82%', y: '16%', size: 'text-base font-mono tracking-widest', rotate: '-10deg', delay: '-9s', dur: '19s', opacity: 0.055 },
  { text: '₹', x: '91%', y: '64%', size: 'text-5xl', rotate: '12deg', delay: '-5s', dur: '17s', opacity: 0.07 },
  { text: '₹100', x: '72%', y: '86%', size: 'text-sm font-mono tracking-widest', rotate: '-6deg', delay: '-11s', dur: '21s', opacity: 0.05 },
  { text: '%', x: '29%', y: '44%', size: 'text-3xl font-mono', rotate: '-15deg', delay: '-6s', dur: '23s', opacity: 0.045 },
  { text: '₹', x: '64%', y: '38%', size: 'text-3xl', rotate: '10deg', delay: '-3s', dur: '18s', opacity: 0.055 },
  { text: '+₹', x: '10%', y: '50%', size: 'text-2xl font-mono', rotate: '-6deg', delay: '-8s', dur: '20s', opacity: 0.05 },
  { text: '₹', x: '45%', y: '60%', size: 'text-3xl', rotate: '16deg', delay: '-12s', dur: '24s', opacity: 0.04 },
  { text: '0.0%', x: '87%', y: '38%', size: 'text-xs font-mono tracking-widest', rotate: '7deg', delay: '-1s', dur: '21s', opacity: 0.045 },
];

/**
 * Subtle dark money-themed backdrop: obsidian-emerald vault glow,
 * faint hairline currency-note rings, rising compound curve, and slow-drifting ₹ glyphs.
 * 100% offline-safe, pure CSS + SVG, zero visual clutter.
 */
export default function MoneyBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#020503]"
    >
      {/* Subtle deep wealth vignette (emerald vault + faint warm gold accent) */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 72% 46%, rgba(16, 185, 129, 0.14) 0%, rgba(6, 78, 59, 0.08) 32%, transparent 65%), radial-gradient(circle at 14% 22%, rgba(234, 179, 8, 0.07) 0%, transparent 45%), radial-gradient(circle at 20% 85%, rgba(16, 185, 129, 0.06) 0%, transparent 48%), linear-gradient(180deg, #020503 0%, #040a07 50%, #020303 100%)',
        }}
      />

      {/* Ultra-faint ledger / banknote grid */}
      <div
        className="absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(52, 211, 153, 0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(52, 211, 153, 0.45) 1px, transparent 1px)',
          backgroundSize: '72px 72px',
          maskImage: 'radial-gradient(circle at 55% 50%, black 20%, transparent 85%)',
          WebkitMaskImage: 'radial-gradient(circle at 55% 50%, black 20%, transparent 85%)',
        }}
      />

      {/* Subtle wireframe coin/note watermark & rising wealth curve */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="rg-line-grad" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0" />
            <stop offset="45%" stopColor="#10b981" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#fbbf24" stopOpacity="0.16" />
          </linearGradient>
        </defs>

        {/* Faint guilloche coin rings on right behind card stack */}
        <circle cx="1050" cy="450" r="210" fill="none" stroke="rgba(16,185,129,0.06)" strokeWidth="1" strokeDasharray="4 8" />
        <circle cx="1050" cy="450" r="280" fill="none" stroke="rgba(255,255,255,0.035)" strokeWidth="1" />
        <circle cx="1050" cy="450" r="350" fill="none" stroke="rgba(16,185,129,0.045)" strokeWidth="1" strokeDasharray="2 12" />

        {/* Subtle banknote corner frame watermark bottom-left */}
        <rect
          x="36"
          y="640"
          width="240"
          height="120"
          rx="12"
          fill="none"
          stroke="rgba(234,179,8,0.06)"
          strokeWidth="1"
          transform="rotate(-8 156 700)"
        />
        <rect
          x="46"
          y="650"
          width="220"
          height="100"
          rx="8"
          fill="none"
          stroke="rgba(16,185,129,0.05)"
          strokeWidth="1"
          strokeDasharray="3 5"
          transform="rotate(-8 156 700)"
        />

        {/* Faint rising wealth / compounding curve */}
        <path
          d="M -20 790 C 260 760, 420 670, 620 600 S 980 420, 1180 280 S 1380 150, 1480 90"
          fill="none"
          stroke="url(#rg-line-grad)"
          strokeWidth="1.5"
        />
        <path
          d="M -20 830 C 300 810, 510 730, 740 650 S 1060 490, 1280 360 S 1410 260, 1480 210"
          fill="none"
          stroke="rgba(16,185,129,0.06)"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
      </svg>

      {/* Slow-drifting faint ₹ / note glyphs */}
      {MONEY_GLYPHS.map((g, i) => (
        <span
          key={i}
          className={`rg-money-drift absolute select-none font-semibold text-emerald-300 ${g.size}`}
          style={{
            left: g.x,
            top: g.y,
            opacity: g.opacity,
            color: i % 3 === 1 ? '#fde68a' : '#6ee7b7',
            '--rg-rot': g.rotate,
            animationDuration: g.dur,
            animationDelay: g.delay,
          }}
        >
          {g.text}
        </span>
      ))}

      {/* Subtle corner dark vignette so text always pops */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 42%, rgba(0, 0, 0, 0.72) 100%)',
        }}
      />
    </div>
  );
}
