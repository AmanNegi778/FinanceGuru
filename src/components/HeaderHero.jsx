import React from 'react';
import { ArrowRight, Lock } from 'lucide-react';
import AnimatedCardStack from './AnimatedCardStack';

export function TopHeader({ onNavigate }) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#020503]/75 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex shrink-0 items-center text-left cursor-pointer focus:outline-none"
        >
          <span className="text-base font-bold tracking-tight text-white">
            Rupee<span className="text-emerald-400">Guard</span>
          </span>
        </button>
      </div>
    </header>
  );
}

export function HeroOverview({
  profileCompleted,
  onStartProfile,
  onLoadDemo,
  onOpenStep,
}) {
  return (
    <section className="animate-fade-in relative min-h-[calc(100vh-4rem)] overflow-hidden bg-transparent">
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-7xl grid-cols-1 items-center gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-0">
        {/* Left Minimal Editorial Hero */}
        <div className="z-10 lg:col-span-6">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-zinc-400">
            PERSONAL FINANCE SHIELD · INDIA
          </p>

          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-[58px] lg:leading-[1.06]">
            Every clause.
            <br />
            Every leak.
            <br />
            <span className="text-emerald-400">One view.</span>
          </h1>

          <p className="mt-5 max-w-md text-sm leading-relaxed text-zinc-400 sm:text-base">
            Catch 42% card debt sitting beside low yield FDs, undisclosed loan fees, and tax regime myths. Start with your profile to unlock every check.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStartProfile}
              className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-semibold text-black transition hover:bg-zinc-200 active:scale-[0.98] cursor-pointer"
            >
              <span>{profileCompleted ? 'Edit Profile' : 'Start Profile'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onLoadDemo}
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.04] px-6 py-3.5 text-sm font-medium text-white transition hover:border-white/40 hover:bg-white/[0.08] cursor-pointer"
            >
              <span>Explore Live Demo</span>
            </button>
          </div>

          <div className="mt-7 flex items-center gap-2 font-mono text-[11px] text-zinc-500">
            {profileCompleted ? (
              <button
                type="button"
                onClick={() => onOpenStep('step-cashflow')}
                className="text-emerald-400 hover:underline cursor-pointer"
              >
                PROFILE READY → OPEN STEP 2 CASHFLOW
              </button>
            ) : (
              <>
                <Lock className="h-3 w-3 text-zinc-600" />
                <span>STEPS 2 TO 7 UNLOCK AFTER STEP 1 PROFILE</span>
              </>
            )}
          </div>

          <div className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-white/10 pt-6 font-mono">
            <div>
              <span className="block text-lg font-semibold text-white sm:text-xl">
                ₹36K
              </span>
              <span className="mt-0.5 block text-[10px] tracking-wider text-zinc-500">
                CARD VS FD LEAK
              </span>
            </div>
            <div>
              <span className="block text-lg font-semibold text-white sm:text-xl">
                ₹63K
              </span>
              <span className="mt-0.5 block text-[10px] tracking-wider text-zinc-500">
                KFS FEE CAUGHT
              </span>
            </div>
            <div>
              <span className="block text-lg font-semibold text-emerald-400 sm:text-xl">
                ₹22.2L
              </span>
              <span className="mt-0.5 block text-[10px] tracking-wider text-zinc-500">
                TENURE SAVINGS
              </span>
            </div>
          </div>
        </div>

        {/* Right 3D Animated Stacked Cards */}
        <div className="lg:col-span-6">
          <AnimatedCardStack />
        </div>
      </div>
    </section>
  );
}

export default TopHeader;
