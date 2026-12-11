import React from 'react';
import { DominoTile } from '../../types/domino';

interface DominoTileSvgProps {
  tile: DominoTile;
  selected?: boolean;
  disabled?: boolean;
  claimedByLabel?: string;
  onClick?: () => void;
}

const PIP_COORDS: Record<number, [number, number][]> = {
  0: [],
  1: [[50, 50]],
  2: [
    [26, 26],
    [74, 74],
  ],
  3: [
    [26, 26],
    [50, 50],
    [74, 74],
  ],
  4: [
    [26, 26],
    [74, 26],
    [26, 74],
    [74, 74],
  ],
  5: [
    [26, 26],
    [74, 26],
    [50, 50],
    [26, 74],
    [74, 74],
  ],
  6: [
    [26, 24],
    [74, 24],
    [26, 50],
    [74, 50],
    [26, 76],
    [74, 76],
  ],
};

export const DominoTileSvg: React.FC<DominoTileSvgProps> = ({
  tile,
  selected = false,
  disabled = false,
  claimedByLabel,
  onClick,
}) => {
  const isClaimed = Boolean(claimedByLabel) && !selected;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={`Domino tile ${tile.a}-${tile.b} (${tile.value} pts)${
        claimedByLabel ? ` — already entered for ${claimedByLabel}` : ''
      }`}
      aria-pressed={selected}
      aria-disabled={isClaimed || disabled}
      className={`group relative flex flex-col items-center justify-center rounded-lg sm:rounded-xl p-0.5 sm:p-1.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
        selected
          ? 'bg-gradient-to-br from-indigo-600 via-teal-500 to-amber-500 ring-2 ring-amber-400 shadow-[0_0_12px_rgba(79,70,229,0.5)] -translate-y-0.5'
          : isClaimed
          ? 'bg-rose-50/90 dark:bg-rose-950/40 border border-rose-300/90 dark:border-rose-800/80 opacity-60 cursor-not-allowed'
          : disabled
          ? 'opacity-40 cursor-not-allowed bg-slate-100 dark:bg-slate-800'
          : 'bg-slate-100/85 dark:bg-slate-800/85 hover:bg-indigo-50 dark:hover:bg-slate-700 hover:-translate-y-0.5 border border-slate-200 dark:border-slate-700'
      }`}
    >
      {selected && (
        <span className="absolute -top-1.5 -right-1.5 z-10 min-w-[16px] h-[16px] px-1 rounded-full bg-indigo-700 text-amber-300 border border-amber-300 text-[8px] sm:text-[9px] font-black leading-none flex items-center justify-center shadow-sm tabular-score pointer-events-none">
          +{tile.value}
        </span>
      )}
      {isClaimed && (
        <span className="absolute -top-1.5 -right-1.5 z-10 min-w-[16px] h-[15px] px-1 rounded-full bg-rose-600 text-white border border-white dark:border-slate-900 text-[7.5px] sm:text-[8.5px] font-black leading-none flex items-center justify-center shadow-sm pointer-events-none">
          {claimedByLabel}
        </span>
      )}
      <svg viewBox="0 0 100 190" className="w-8 h-[48px] sm:w-12 sm:h-[82px]">
        <rect
          x="3"
          y="3"
          width="94"
          height="184"
          rx="14"
          fill={selected ? '#FEFCE8' : isClaimed ? '#FFF1F2' : '#FFFDF6'}
          stroke={
            selected ? '#F59E0B' : isClaimed ? '#FB7185' : tile.isDouble ? '#94A3B8' : '#CBD5E1'
          }
          strokeWidth={selected ? '5.5' : '3'}
        />
        <line
          x1="14"
          y1="95"
          x2="86"
          y2="95"
          stroke={selected ? '#4F46E5' : '#1E293B'}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <circle cx="50" cy="95" r="3.8" fill={selected ? '#F59E0B' : '#D97706'} />

        {/* Top half pips (tile.a) */}
        <g transform="translate(0, 0)">
          {(PIP_COORDS[tile.a] || []).map(([cx, cy], idx) => (
            <circle
              key={`top-${idx}`}
              cx={cx}
              cy={cy * 0.9}
              r="7.6"
              fill={tile.a === 0 ? 'transparent' : selected ? '#1E1B4B' : '#0F172A'}
            />
          ))}
        </g>

        {/* Bottom half pips (tile.b) */}
        <g transform="translate(0, 98)">
          {(PIP_COORDS[tile.b] || []).map(([cx, cy], idx) => (
            <circle
              key={`bot-${idx}`}
              cx={cx}
              cy={cy * 0.88}
              r="7.6"
              fill={tile.b === 0 ? 'transparent' : selected ? '#1E1B4B' : '#0F172A'}
            />
          ))}
        </g>
      </svg>
    </button>
  );
};
