import React from 'react';
import { getTileById } from '../../engine/scoringEngine';

interface MiniDominoChipProps {
  tileId: string;
  compact?: boolean;
}

export const MiniDominoChip: React.FC<MiniDominoChipProps> = ({ tileId, compact = false }) => {
  const tile = getTileById(tileId);
  const a = tile ? tile.a : tileId.split('-')[0] || '?';
  const b = tile ? tile.b : tileId.split('-')[1] || '?';
  const isDouble = tile ? tile.isDouble : a === b;
  const value = tile ? tile.value : Number(a) + Number(b) || 0;

  return (
    <span
      title={`${a}|${b} (${value} pts)`}
      className={`inline-flex items-center rounded border font-mono font-bold tabular-nums leading-none select-none shrink-0 ${
        compact ? 'text-[9px] px-1 py-0.5' : 'text-[9.5px] px-1.5 py-0.5'
      } ${
        isDouble
          ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
          : 'bg-slate-50 dark:bg-slate-900 border-slate-300/90 dark:border-slate-700 text-slate-800 dark:text-slate-200'
      }`}
    >
      <span>{a}</span>
      <span className="mx-0.5 opacity-45">|</span>
      <span>{b}</span>
    </span>
  );
};
