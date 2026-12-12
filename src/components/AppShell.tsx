import React from 'react';
import { Award, BookOpen, Compass, HardDriveDownload, Languages, ShieldCheck, Wifi, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { ProfileRecord } from '../engine/types';
import { BrandMark } from './BrandMark';

export type AppRoute =
  | { name: 'home' }
  | { name: 'mission'; caseId: string; mode?: 'learner' | 'facilitator' | 'demo' }
  | { name: 'results'; attemptId: string }
  | { name: 'passport' }
  | { name: 'packs' }
  | { name: 'facilitator' }
  | { name: 'demo' }
  | { name: 'translate' }
  | { name: 'extension' }
  | { name: 'check'; notice?: string }
  | { name: 'admin' }
  | { name: 'protected-link'; linkId: string; notice?: string }
  | { name: 'verify'; url?: string; text?: string; title?: string; company?: string };

interface AppShellProps {
  route: AppRoute;
  navigate: (to: string) => void;
  activeProfile: ProfileRecord;
  isMemoryFallback: boolean;
  onQuickStartFlagship: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  route,
  navigate,
  activeProfile,
  isMemoryFallback,
  onQuickStartFlagship,
  children,
}) => {
  const isOnline = useOnlineStatus();
  const inMission = route.name === 'mission';

  const navItems = [
    { label: 'Home', path: '/', active: route.name === 'home' },
    { label: 'Link Guard', path: '/extension', active: route.name === 'extension' || route.name === 'verify' },
    { label: 'Check a Link', path: '/check', active: route.name === 'check' },
    { label: 'Passport', path: '/passport', active: route.name === 'passport' },
    { label: 'Packs', path: '/packs', active: route.name === 'packs' },
    { label: 'Translate', path: '/translate', active: route.name === 'translate' },
    { label: 'Demo', path: '/demo', active: route.name === 'demo' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FC] text-[#0D1B3E]">
      {/* Top Bar: hidden on mobile inside mission so workspace maximizes vertical space */}
      <header
        className={`sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#DCE4F2] no-print ${
          inMission ? 'hidden lg:block' : ''
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 lg:px-8 h-13 lg:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="whitespace-nowrap shrink-0 focus-visible:outline-none"
          >
            <BrandMark />
          </a>

          {/* Zone 2: Concise single-line desktop nav links */}
          <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-6">
            {navItems.map((item) => (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(item.path);
                }}
                aria-current={item.active ? 'page' : undefined}
                className={`py-1.5 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  item.active
                    ? 'text-[#1652F0] border-[#1652F0]'
                    : 'text-[#42527A] border-transparent hover:text-[#0D1B3E] hover:border-[#DCE4F2]'
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Zone 3: 1 Primary Action (Desktop) / Compact status & Demo shortcut (Mobile) */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onQuickStartFlagship}
              className="hidden lg:inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start Flagship
            </button>
            <button
              type="button"
              onClick={() => navigate('/packs')}
              className="lg:hidden inline-flex items-center gap-1.5 min-h-[40px] px-2.5 text-xs font-semibold text-[#0D1B3E] hover:text-[#1652F0] whitespace-nowrap shrink-0 cursor-pointer"
              aria-label={`Active learner: ${activeProfile.nickname}. Open profiles and packs.`}
            >
              <span className="truncate max-w-[115px]">{activeProfile.nickname}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Memory fallback / offline banner (non-sticky so it never counts against 15% mobile sticky cap) */}
      {(isMemoryFallback || !isOnline) && (
        <div className="bg-white border-b border-[#DCE4F2] px-4 py-2 text-xs text-[#0D1B3E] no-print">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            {!isOnline && (
              <div className="flex items-center gap-2 font-medium text-[#00687C]">
                <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Offline Mode · Running locally from saved app shell and browser storage.</span>
              </div>
            )}
            {isMemoryFallback && (
              <div className="font-medium text-[#9E0B4E]">
                Temporary memory mode · Local storage is restricted here, so progress resets if you close this tab.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className={`flex-1 ${inMission ? 'pb-6' : 'pb-20 lg:pb-12'}`}>{children}</main>

      {/* Footer (desktop & non-mission mobile) */}
      {!inMission && (
        <footer className="border-t border-[#DCE4F2] bg-white py-6 px-4 lg:px-8 text-xs text-[#42527A] no-print">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <BrandMark iconOnly sizePx={20} />
              <span className="font-semibold text-[#0D1B3E]">TryFirst by G2T · GiiT Girls in Tech</span>
              <span aria-hidden="true">·</span>
              <span>Fictional practice simulator for Ugandan students</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                {isOnline ? <Wifi className="w-3.5 h-3.5 text-[#00687C]" aria-hidden="true" /> : <WifiOff className="w-3.5 h-3.5 text-[#9E0B4E]" aria-hidden="true" />}
                {isOnline ? 'Online' : 'Offline'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => navigate('/extension')}
                className="font-semibold text-[#00687C] hover:underline cursor-pointer"
              >
                Link Guard Plug-in
              </button>
              <button
                type="button"
                onClick={() => navigate('/check')}
                className="font-semibold text-[#00687C] hover:underline cursor-pointer"
              >
                Check a Link
              </button>
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="font-semibold text-[#42527A] hover:text-[#0D1B3E] hover:underline cursor-pointer"
              >
                School Dashboard
              </button>
              <button
                type="button"
                onClick={() => navigate('/demo')}
                className="font-semibold text-[#1652F0] hover:underline cursor-pointer"
              >
                Demo Mode
              </button>
              <button
                type="button"
                onClick={() => navigate('/facilitator')}
                className="font-semibold text-[#42527A] hover:text-[#0D1B3E] hover:underline cursor-pointer"
              >
                Facilitator Totals
              </button>
            </div>
          </div>
        </footer>
      )}

      {/* Mobile Bottom Tab Bar (hidden inside mission workspace, safe-area aware for iOS) */}
      {!inMission && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 min-h-14 pb-safe bg-white/95 backdrop-blur-md border-t border-[#DCE4F2] grid grid-cols-5 items-center no-print"
        >
          <button
            type="button"
            onClick={() => navigate('/')}
            className={`flex flex-col items-center justify-center h-14 cursor-pointer ${
              route.name === 'home' ? 'text-[#1652F0]' : 'text-[#42527A]'
            }`}
          >
            <Compass className="w-5 h-5" aria-hidden="true" />
            <span className="text-[11px] font-semibold mt-0.5 whitespace-nowrap">Missions</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/extension')}
            className={`flex flex-col items-center justify-center h-14 cursor-pointer ${
              route.name === 'extension' || route.name === 'verify'
                ? 'text-[#1652F0]'
                : 'text-[#42527A]'
            }`}
          >
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            <span className="text-[11px] font-semibold mt-0.5 whitespace-nowrap">Guard</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/passport')}
            className={`flex flex-col items-center justify-center h-14 cursor-pointer ${
              route.name === 'passport' ? 'text-[#1652F0]' : 'text-[#42527A]'
            }`}
          >
            <Award className="w-5 h-5" aria-hidden="true" />
            <span className="text-[11px] font-semibold mt-0.5 whitespace-nowrap">Passport</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/packs')}
            className={`flex flex-col items-center justify-center h-14 cursor-pointer ${
              route.name === 'packs' ? 'text-[#1652F0]' : 'text-[#42527A]'
            }`}
          >
            <HardDriveDownload className="w-5 h-5" aria-hidden="true" />
            <span className="text-[11px] font-semibold mt-0.5 whitespace-nowrap">Packs</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/translate')}
            className={`flex flex-col items-center justify-center h-14 cursor-pointer ${
              route.name === 'translate' ? 'text-[#1652F0]' : 'text-[#42527A]'
            }`}
          >
            <Languages className="w-5 h-5" aria-hidden="true" />
            <span className="text-[11px] font-semibold mt-0.5 whitespace-nowrap">Translate</span>
          </button>
        </nav>
      )}
    </div>
  );
};

export { BookOpen };
