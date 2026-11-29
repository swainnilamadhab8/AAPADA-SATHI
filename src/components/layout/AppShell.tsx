import React from 'react';
import { ConnectivityBanner } from '../offline/ConnectivityBanner';
import { VoiceAssistantBar } from '../ui/VoiceAssistantBar';
import { BottomNav } from './BottomNav';
import { Header } from './Header';

export interface AppShellProps {
  title?: string;
  showBack?: boolean;
  onBack?: () => void;
  showBottomNav?: boolean;
  showHeader?: boolean;
  children: React.ReactNode;
}

export function AppShell({
  title,
  showBack = false,
  onBack,
  showBottomNav = true,
  showHeader = true,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-dvh bg-slate-200/70 flex justify-center">
      <div className="w-full max-w-md min-h-dvh bg-[#F3F6FA] flex flex-col shadow-xl relative">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded-lg focus:bg-navy-900 focus:text-white focus:text-xs focus:font-bold"
        >
          Skip to main content
        </a>
        {showHeader && <Header title={title} showBack={showBack} onBack={onBack} />}
        <VoiceAssistantBar />
        <ConnectivityBanner />

        <main
          id="main-content"
          tabIndex={-1}
          className={[
            'flex-1 px-4 py-4 space-y-5 focus:outline-none',
            showBottomNav ? 'pb-24' : 'pb-8',
          ].join(' ')}
        >
          {children}
        </main>

        {showBottomNav && <BottomNav />}
      </div>
    </div>
  );
}
