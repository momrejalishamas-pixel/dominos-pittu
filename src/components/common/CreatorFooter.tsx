import React from 'react';

export const CreatorFooter: React.FC = () => {
  return (
    <footer className="mt-4 sm:mt-6 border-t border-sky-200/70 dark:border-slate-800/70 glass-panel py-3 sm:py-3.5 px-3 sm:px-6 no-print">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-1.5 sm:gap-4 text-xs text-slate-500 dark:text-slate-400">
        <div className="space-y-0.5 text-center sm:text-left">
          <p className="text-xs sm:text-[13px] font-bold tracking-tight text-slate-800 dark:text-slate-100">
            DOMINOS PITTU – Match Scoreboard &amp; Tournament Manager
          </p>
          <div className="flex items-center justify-center sm:justify-start gap-1.5">
            <span className="font-sans text-[11px] sm:text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
              Created by – M Ali Sha
            </span>
            <svg
              viewBox="0 0 110 28"
              className="h-4 w-16 shrink-0 opacity-85"
              aria-label="Handwritten signature graphic"
            >
              <path
                d="M4 21 C10 6, 16 6, 18 19 C20 10, 26 7, 29 19 C32 14, 38 14, 42 18 C47 19, 52 10, 56 17 C60 15, 67 16, 73 14 C80 12, 92 15, 105 12"
                fill="none"
                stroke="#DC2626"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M14 24 C36 22, 65 21, 96 20"
                fill="none"
                stroke="#DC2626"
                strokeWidth="1.2"
                strokeLinecap="round"
                opacity="0.85"
              />
            </svg>
          </div>
        </div>
        <div className="text-center sm:text-right text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
          <p className="font-semibold text-slate-600 dark:text-slate-300">28 Domino Tiles, 4 Players</p>
          <p>Play Smart • Score Accurate • Compete Fairly</p>
        </div>
      </div>
    </footer>
  );
};
