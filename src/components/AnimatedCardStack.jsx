import React, { useEffect, useRef } from 'react';

const LAYERS = [-1.47, -0.73, 0, 0.73, 1.47];

const RUPEE_CARDS = [
  {
    id: 'card-trap',
    tag: 'CARD TRAP',
    metric: '-₹36,125 / YR',
    holder: '42% APR + 18% GST',
    meta: 'VS 4.4% FD',
    gradient:
      'radial-gradient(circle at 20% 25%, rgba(244,63,94,0.85), transparent 55%), radial-gradient(circle at 80% 75%, rgba(127,29,29,0.9), transparent 60%), linear-gradient(135deg, #12060a 0%, #3b0a18 45%, #09090b 100%)',
    accentDot: '#fb7185',
  },
  {
    id: 'home-loan',
    tag: 'PREPAY TRICK',
    metric: 'SAVE ₹22,15,566',
    holder: 'HOME LOAN · ₹10K/MO',
    meta: 'REDUCE TENURE',
    gradient:
      'radial-gradient(circle at 18% 70%, rgba(16,185,129,0.82), transparent 55%), radial-gradient(circle at 85% 20%, rgba(6,78,59,0.9), transparent 58%), linear-gradient(135deg, #041510 0%, #063729 50%, #09090b 100%)',
    accentDot: '#34d399',
  },
  {
    id: 'kfs-audit',
    tag: 'KFS AUDIT',
    metric: '₹63,000 CAUGHT',
    holder: '₹18K FEE · ₹45K COVER',
    meta: 'RBI 2024-25/18',
    gradient:
      'radial-gradient(circle at 75% 25%, rgba(226,232,240,0.45), transparent 50%), radial-gradient(circle at 20% 80%, rgba(100,116,139,0.55), transparent 58%), linear-gradient(135deg, #111318 0%, #272b35 48%, #09090b 100%)',
    accentDot: '#e2e8f0',
  },
  {
    id: 'ombudsman',
    tag: 'LENDER ROUTER',
    metric: 'RB-IOS · 14448',
    holder: 'BANK/NBFC → RBI',
    meta: 'HFC → NHB GRIDS',
    gradient:
      'radial-gradient(circle at 25% 25%, rgba(99,102,241,0.8), transparent 55%), radial-gradient(circle at 80% 75%, rgba(30,58,138,0.9), transparent 60%), linear-gradient(135deg, #070a1a 0%, #172054 48%, #09090b 100%)',
    accentDot: '#93c5fd',
  },
  {
    id: 'tax-2025',
    tag: 'TAX ACT 2025',
    metric: 'SEC 129 CHECK',
    holder: 'NEW REGIME TRAP',
    meta: 'NO LOAN OFFSET',
    gradient:
      'radial-gradient(circle at 75% 75%, rgba(245,158,11,0.68), transparent 55%), radial-gradient(circle at 20% 25%, rgba(120,53,15,0.85), transparent 58%), linear-gradient(135deg, #140d04 0%, #3d2409 48%, #09090b 100%)',
    accentDot: '#fcd34d',
  },
];

function ChipSvg({ id }) {
  return (
    <svg
      className="h-6 w-6 sm:h-7 sm:w-7"
      viewBox="0 0 60 60"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M20 8H40V14C40.0016 14.5299 40.2128 15.0377 40.5875 15.4125C40.9623 15.7872 41.4701 15.9984 42 16H59V24H42C41.4701 24.0016 40.9623 24.2128 40.5875 24.5875C40.2128 24.9623 40.0016 25.4701 40 26V52H20V8ZM18 8H8.00039C4.47435 8 1.56576 10.6083 1.08 14H18V8ZM1 16V24V26V34V36V44H18V36H1V34H18V26H1V24H18V16H1ZM1.08 46C1.56576 49.3917 4.47435 52 8.00039 52H18V46H1.08ZM42 14V8H52.0004C55.5264 8 58.4342 10.6084 58.92 14H42ZM59 26H42V34H59V26ZM59 36H42V44H59V36ZM52.0004 52H42V46H58.92C58.4342 49.3916 55.5264 52 52.0004 52Z"
        fill={`url(#rg-chip-${id})`}
      />
      <defs>
        <linearGradient
          id={`rg-chip-${id}`}
          x1="30"
          y1="8"
          x2="30"
          y2="52"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#9CA3AF" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/**
 * 3D layered stacked card carousel modeled after animated-cards.html
 * Uses 100% offline-safe animated aurora metallic surfaces (zero network/video dependency).
 */
export default function AnimatedCardStack() {
  const containerRef = useRef(null);
  const stageRef = useRef(null);
  const cardRefs = useRef([]);

  useEffect(() => {
    const container = containerRef.current;
    const stage = stageRef.current;
    if (!container || !stage) return;

    const cardCount = RUPEE_CARDS.length;
    const metrics = { cardW: 320, cardH: 201 };
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    let progress = 0;
    let rafId = 0;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const w = rect.width || window.innerWidth;
      const h = rect.height || window.innerHeight;
      let cw = Math.round(Math.min(w * 0.62, 336));
      cw = Math.round(cw * Math.min(1, Math.max(0.72, h / 620)));
      cw = Math.min(336, Math.max(210, cw));
      metrics.cardW = cw;
      metrics.cardH = Math.round(cw / 1.5925);
      stage.style.width = `${cw}px`;
      stage.style.height = `${metrics.cardH}px`;
      cardRefs.current.forEach((el) => {
        if (!el) return;
        el.style.width = `${cw}px`;
        el.style.height = `${metrics.cardH}px`;
      });
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    window.addEventListener('resize', resize);

    const onMove = (e) => {
      mouse.tx = Math.max(-1, Math.min(1, (e.clientX - window.innerWidth / 2) / (window.innerWidth / 2)));
      mouse.ty = Math.max(-1, Math.min(1, (e.clientY - window.innerHeight / 2) / (window.innerHeight / 2)));
    };
    const onLeave = () => {
      mouse.tx = 0;
      mouse.ty = 0;
    };
    window.addEventListener('mousemove', onMove);
    document.addEventListener('mouseleave', onLeave);

    const render = () => {
      progress += 0.0022;
      mouse.x += (mouse.tx - mouse.x) * 0.08;
      mouse.y += (mouse.ty - mouse.y) * 0.08;

      const stageH = Math.max(520, container.clientHeight || 620);
      const cardH = metrics.cardH;
      const rounded = Math.round(progress);
      const diff = progress - rounded;
      const eased = Math.sign(diff) * (Math.pow(Math.abs(diff) * 2, 4.2) / 2);
      const virt = rounded + eased;

      for (let i = 0; i < cardCount; i += 1) {
        const card = cardRefs.current[i];
        if (!card) continue;

        let offset = i - virt;
        const half = cardCount / 2;
        while (offset > half) offset -= cardCount;
        while (offset < -half) offset += cardCount;

        const a = Math.abs(offset);
        const sign = Math.sign(offset);

        if (a > 3) {
          card.style.visibility = 'hidden';
          continue;
        }
        card.style.visibility = 'visible';

        const gap = 30;
        const peek = -36;
        const D = 1350;
        let y = 0;
        let z = 0;
        let rot = 0;

        if (a <= 1) {
          const e1 = a * a * (3 - 2 * a);
          y = -sign * (e1 * (cardH + gap));
          z = 260 + e1 * (110 - 260);
          rot = e1 * 132;
        } else if (a <= 2) {
          const t = a - 1;
          const e2 = t * t * (3 - 2 * t);
          const yS = cardH + gap;
          const zE = -110;
          const sE = D / (D - zE);
          const yE = (stageH / 2 - peek) / sE - cardH / 2;
          y = -sign * (yS + e2 * (yE - yS));
          z = 110 + e2 * (zE - 110);
          rot = 132 + e2 * (175 - 132);
        } else {
          const t3 = Math.min(a - 2, 1);
          const e3 = t3 * t3 * (3 - 2 * t3);
          const zS = -110;
          const zE3 = -260;
          const sE2 = D / (D - zS);
          const yE2 = (stageH / 2 - peek) / sE2 - cardH / 2;
          const sE3 = D / (D - zE3);
          const yE3 = (stageH / 2 + 120) / sE3 + cardH / 2;
          y = -sign * (yE2 + e3 * (yE3 - yE2));
          z = zS + e3 * (zE3 - zS);
          rot = 175 + e3 * (195 - 175);
        }

        const cf = Math.max(0, 1 - a);
        const tx = -mouse.y * 12 * cf;
        const ty = mouse.x * 15 * cf;

        card.style.zIndex = String(Math.round(z + 500));
        card.style.transform = `translateY(${y.toFixed(2)}px) translateZ(${z.toFixed(
          2
        )}px) rotateX(${(-sign * rot + tx).toFixed(2)}deg) rotateY(${ty.toFixed(
          2
        )}deg) rotateZ(-3deg)`;
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative flex h-[460px] w-full items-center justify-center overflow-hidden sm:h-[560px] lg:h-[620px] select-none"
      aria-label="Animated FinanceGuru feature cards"
    >
      {/* Subtle radial glow behind card stack */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-72 w-72 rounded-full bg-emerald-500/12 blur-3xl"
      />
      <div className="rg-card-persp pointer-events-none relative flex h-full w-full items-center justify-center">
        <div ref={stageRef} className="rg-card-stage">
          {RUPEE_CARDS.map((card, i) => (
            <div
              key={card.id}
              ref={(el) => {
                cardRefs.current[i] = el;
              }}
              className="rg-card-3d"
            >
              {LAYERS.map((z, k) => {
                if (k === LAYERS.length - 1) {
                  // Front Face
                  return (
                    <div
                      key={k}
                      className="rg-card-layer rg-card-face"
                      style={{ transform: `translateZ(${z}px)` }}
                    >
                      <div
                        className="rg-card-aurora"
                        style={{
                          backgroundImage: card.gradient,
                          animationDelay: `${-i * 2.1}s`,
                        }}
                      />
                      <div
                        className="rg-card-sheen"
                        style={{ animationDelay: `${i * 1.1}s` }}
                      />
                      <div className="relative z-10 flex h-full flex-col justify-between bg-black/15 p-5 sm:p-6">
                        <div className="flex items-start justify-between">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.18em] text-white/75">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: card.accentDot }}
                            />
                            {card.tag}
                          </span>
                          <span className="text-sm font-extrabold tracking-tight text-white/95 sm:text-base">
                            FinanceGuru
                          </span>
                        </div>

                        <div className="flex items-center">
                          <ChipSvg id={i} />
                        </div>

                        <div className="flex items-end justify-between">
                          <div className="font-mono">
                            <div className="text-sm font-semibold tracking-wider text-white sm:text-base">
                              {card.metric}
                            </div>
                            <div className="mt-0.5 text-[9px] tracking-[0.12em] text-white/65">
                              {card.holder}
                            </div>
                          </div>
                          {/* Overlapping translucent circles from animated-cards.html */}
                          <div className="flex items-center opacity-90">
                            <span className="block h-5 w-5 rounded-full border border-white/15 bg-white/20 sm:h-6 sm:w-6" />
                            <span className="-ml-3 block h-5 w-5 rounded-full border border-white/15 bg-white/35 sm:h-6 sm:w-6" />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }

                if (k === 0) {
                  // Back Face (magnetic stripe + monospace details)
                  return (
                    <div
                      key={k}
                      className="rg-card-layer rg-card-face"
                      style={{ transform: `translateZ(${z}px) rotateX(180deg)` }}
                    >
                      <div
                        className="rg-card-aurora scale-110 blur-xl"
                        style={{ backgroundImage: card.gradient }}
                      />
                      <div className="absolute left-0 right-0 top-4 z-10 h-7 bg-black/85 backdrop-blur-md sm:top-5 sm:h-9" />
                      <div className="absolute bottom-4 left-5 z-20 flex flex-col gap-1 font-mono sm:bottom-5 sm:left-6">
                        <span className="text-[11px] font-medium tracking-[0.14em] text-white sm:text-xs">
                          {card.metric}
                        </span>
                        <span className="flex items-center gap-2 text-[8px] tracking-[0.06em] text-white/70 sm:text-[9px]">
                          <span>{card.holder}</span>
                          <span className="text-white/40">•</span>
                          <span>{card.meta}</span>
                        </span>
                      </div>
                    </div>
                  );
                }

                // Metallic edge mid-layers
                return (
                  <div
                    key={k}
                    className="rg-card-layer rg-card-mid"
                    style={{ transform: `translateZ(${z}px)` }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
