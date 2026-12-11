import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Check, Hand, Lock, RotateCcw, Sparkles, X } from 'lucide-react';
import {
  ALL_28_DOMINO_TILES,
  calculateTilesPoints,
  getTileById,
  hasFourDoubles,
} from '../../engine/scoringEngine';
import { Language } from '../../types/domino';
import { DominoTileSvg } from '../common/DominoTileSvg';

interface DominoTilePickerModalProps {
  isOpen: boolean;
  language: Language;
  slotIndex: 0 | 1 | 2 | 3;
  playerName: string;
  playerColorClass: string;
  holdThreshold: 5 | 7 | 10;
  initialSelectedTiles: string[];
  claimedTiles: Record<string, { slotIndex: 0 | 1 | 2 | 3; playerName: string }>;
  activeMitSlot: 0 | 1 | 2 | 3 | null;
  activeMitPlayerName: string | null;
  activeHoldSlot: 0 | 1 | 2 | 3 | null;
  activeHoldPlayerName: string | null;
  mustDeclareMitOrHold?: boolean;
  onConfirm: (selectedTiles: string[], totalPoints: number, isFourDoubles: boolean) => void;
  onTriggerMit: () => void;
  onTriggerHold: (selectedTiles: string[], totalPoints: number) => void;
  onTriggerFourDoublesVoid: (selectedTiles: string[]) => void;
  onTileTapSound: () => void;
  onNotifyWarning?: (msg: string) => void;
  onClose: () => void;
}

export const DominoTilePickerModal: React.FC<DominoTilePickerModalProps> = ({
  isOpen,
  language,
  slotIndex,
  playerName,
  playerColorClass,
  holdThreshold,
  initialSelectedTiles,
  claimedTiles,
  activeMitSlot,
  activeMitPlayerName,
  activeHoldSlot,
  activeHoldPlayerName,
  mustDeclareMitOrHold = false,
  onConfirm,
  onTriggerMit,
  onTriggerHold,
  onTriggerFourDoublesVoid,
  onTileTapSound,
  onNotifyWarning,
  onClose,
}) => {
  const [selected, setSelected] = useState<string[]>(initialSelectedTiles);
  const [pickerAlert, setPickerAlert] = useState<string | null>(null);
  const bn = language === 'bn';

  React.useEffect(() => {
    if (isOpen) {
      setSelected(initialSelectedTiles);
      setPickerAlert(null);
    }
  }, [isOpen, initialSelectedTiles]);

  const totalPoints = useMemo(() => calculateTilesPoints(selected), [selected]);
  const fourDoublesDetected = useMemo(() => hasFourDoubles(selected), [selected]);

  if (!isOpen) return null;

  const isMitLocked =
    activeHoldSlot !== null || (activeMitSlot !== null && activeMitSlot !== slotIndex);
  const isHoldLocked =
    activeMitSlot !== null || (activeHoldSlot !== null && activeHoldSlot !== slotIndex);
  const isPointLocked = mustDeclareMitOrHold && activeMitSlot === null && activeHoldSlot === null;

  const raiseAlert = (msg: string) => {
    setPickerAlert(msg);
    onNotifyWarning?.(msg);
  };

  const toggleTile = (tileId: string) => {
    const owner = claimedTiles[tileId];
    if (owner) {
      const tile = getTileById(tileId);
      const label = tile ? `${tile.a}|${tile.b}` : tileId;
      raiseAlert(
        bn
          ? `সতর্কবার্তা! এই ঘুটিটি (${label}) ইতিমধ্যে ${owner.playerName}-এর খাতায় এই রাউন্ডে এন্ট্রি করা হয়েছে। একই ঘুটি দ্বিতীয়বার এন্ট্রি করা যাবে না।`
          : `Warning! Tile (${label}) has already been entered for ${owner.playerName} in this round. The same tile cannot be entered twice.`
      );
      return;
    }

    onTileTapSound();
    setPickerAlert(null);
    setSelected((prev) =>
      prev.includes(tileId) ? prev.filter((id) => id !== tileId) : [...prev, tileId]
    );
  };

  const handleClearClick = () => {
    onTileTapSound();
    setSelected([]);
    setPickerAlert(null);
  };

  const handleMitClick = () => {
    if (activeHoldSlot !== null) {
      raiseAlert(
        bn
          ? `সতর্কবার্তা! এই রাউন্ডে ইতিমধ্যে ${activeHoldPlayerName || 'অন্য প্লেয়ার'} HOLD করেছেন। একই রাউন্ডে MIT এবং HOLD একসঙ্গে হতে পারবে না।`
          : `Warning! ${activeHoldPlayerName || 'Another player'} already declared HOLD in this round. MIT and HOLD cannot happen together.`
      );
      return;
    }
    if (activeMitSlot !== null && activeMitSlot !== slotIndex) {
      raiseAlert(
        bn
          ? `সতর্কবার্তা! এই রাউন্ডে ইতিমধ্যে ${activeMitPlayerName || 'অন্য প্লেয়ার'} MIT করেছেন। একই রাউন্ডে দ্বিতীয়বার MIT করা যাবে না।`
          : `Warning! ${activeMitPlayerName || 'Another player'} already declared MIT in this round.`
      );
      return;
    }
    setPickerAlert(null);
    onTriggerMit();
  };

  const handleHoldClick = () => {
    if (activeMitSlot !== null) {
      raiseAlert(
        bn
          ? `সতর্কবার্তা! এই রাউন্ডে ইতিমধ্যে ${activeMitPlayerName || 'অন্য প্লেয়ার'} MIT করেছেন। একই রাউন্ডে HOLD কার্যকর করা যাবে না।`
          : `Warning! ${activeMitPlayerName || 'Another player'} already achieved MIT in this round. HOLD cannot be used in the same round.`
      );
      return;
    }
    if (activeHoldSlot !== null && activeHoldSlot !== slotIndex) {
      raiseAlert(
        bn
          ? `সতর্কবার্তা! এই রাউন্ডে ইতিমধ্যে ${activeHoldPlayerName || 'অন্য প্লেয়ার'} HOLD করেছেন। একই রাউন্ডে দ্বিতীয়বার HOLD করা যাবে না।`
          : `Warning! ${activeHoldPlayerName || 'Another player'} already declared HOLD in this round.`
      );
      return;
    }

    if (selected.length === 0) {
      raiseAlert(
        bn
          ? 'Hold করতে হাতে থাকা গুটি সিলেক্ট করুন (০ পয়েন্ট হলে 0-0 গুটি সিলেক্ট করুন)।'
          : 'Select held tile(s) first (select 0-0 if holding 0 pips).'
      );
      return;
    }

    for (const tileId of selected) {
      const owner = claimedTiles[tileId];
      if (owner) {
        const tile = getTileById(tileId);
        const label = tile ? `${tile.a}|${tile.b}` : tileId;
        raiseAlert(
          bn
            ? `সতর্কবার্তা! এই ঘুটিটি (${label}) ইতিমধ্যে ${owner.playerName}-এর খাতায় এই রাউন্ডে এন্ট্রি করা হয়েছে। একই ঘুটি দ্বিতীয়বার এন্ট্রি করা যাবে না।`
            : `Warning! Tile (${label}) has already been entered for ${owner.playerName} in this round. The same tile cannot be entered twice.`
        );
        return;
      }
    }

    setPickerAlert(null);
    onTriggerHold(selected, totalPoints);
  };

  const handleConfirmPointClick = () => {
    if (isPointLocked) {
      if (selected.length > 0 && totalPoints <= holdThreshold) {
        raiseAlert(
          bn
            ? `MIT বা HOLD ছাড়া ৪ জন প্লেয়ারের পয়েন্ট এন্ট্রি হবে না! হাতে ${totalPoints} পয়েন্ট আছে — HOLD করতে চাইলে "Hold" বাটনে চাপুন।`
            : `4 players cannot enter points without MIT or HOLD! You have ${totalPoints} pts — tap "Hold" to declare HOLD.`
        );
      } else {
        raiseAlert(
          bn
            ? `সতর্কবার্তা! MIT বা HOLD ছাড়া ৪ জন প্লেয়ারের সাধারণ পয়েন্ট এন্ট্রি করা যাবে না। অন্তত ১ জনকে "MIT" অথবা ১–${holdThreshold} পয়েন্টে "Hold" করতে হবে।`
            : `Warning! 4 players cannot enter normal points without MIT or HOLD. One player must tap "MIT" or "Hold" (≤ ${holdThreshold} pts).`
        );
      }
      return;
    }

    for (const tileId of selected) {
      const owner = claimedTiles[tileId];
      if (owner) {
        const tile = getTileById(tileId);
        const label = tile ? `${tile.a}|${tile.b}` : tileId;
        raiseAlert(
          bn
            ? `সতর্কবার্তা! এই ঘুটিটি (${label}) ইতিমধ্যে ${owner.playerName}-এর খাতায় এই রাউন্ডে এন্ট্রি করা হয়েছে। একই ঘুটি দ্বিতীয়বার এন্ট্রি করা যাবে না।`
            : `Warning! Tile (${label}) has already been entered for ${owner.playerName} in this round. The same tile cannot be entered twice.`
        );
        return;
      }
    }
    setPickerAlert(null);
    onConfirm(selected, totalPoints, fourDoublesDetected);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-1.5 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-3xl max-h-[96dvh] flex flex-col rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-sky-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Compact Header */}
        <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-2 sm:py-3 border-b border-sky-200/80 dark:border-slate-800 glass-pastel-sky shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-sm shrink-0 ${playerColorClass}`} />
              <h3 className="text-xs sm:text-base font-extrabold text-slate-900 dark:text-white leading-tight truncate">
                {playerName} — {bn ? '২৮টি গুটি' : '28 Domino Tiles'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 sm:p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800 shrink-0"
            aria-label="Close tile picker"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Active Round Lock Notice (When MIT or HOLD is already marked by another player) */}
        {(activeMitSlot !== null && activeMitSlot !== slotIndex) ||
        (activeHoldSlot !== null && activeHoldSlot !== slotIndex) ? (
          <div className="mx-2.5 sm:mx-5 mt-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-2.5 py-1.5 text-[10.5px] sm:text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5 shrink-0">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>
              {activeMitSlot !== null
                ? bn
                  ? `এই রাউন্ডে ${activeMitPlayerName} MIT করেছেন — শুধু পয়েন্ট এন্ট্রি হবে (HOLD / দ্বিতীয় MIT বন্ধ)।`
                  : `${activeMitPlayerName} marked MIT this round — enter remaining tile points only (HOLD / 2nd MIT locked).`
                : bn
                ? `এই রাউন্ডে ${activeHoldPlayerName} HOLD করেছেন — শুধু পয়েন্ট এন্ট্রি হবে (MIT / দ্বিতীয় HOLD বন্ধ)।`
                : `${activeHoldPlayerName} marked HOLD this round — enter remaining tile points only (MIT / 2nd HOLD locked).`}
            </span>
          </div>
        ) : isPointLocked ? (
          <div className="mx-2.5 sm:mx-5 mt-2 rounded-lg border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/50 px-2.5 py-1.5 text-[10.5px] sm:text-xs font-bold text-rose-900 dark:text-rose-200 flex items-center gap-1.5 shrink-0">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>
              {bn
                ? `বাকি ৩ জনের পয়েন্ট এন্ট্রি হয়ে গেছে (MIT/HOLD ছাড়া)। ৪ জনের পয়েন্ট তখনই হবে যখন ১ জন MIT বা ≤ ${holdThreshold} পয়েন্টে HOLD করবে।`
                : `3 players already entered points without MIT or HOLD. Tap MIT or Hold (≤ ${holdThreshold} pts) — 4 normal point entries are not allowed.`}
            </span>
          </div>
        ) : null}

        {/* Four-Doubles Rule Banner */}
        {fourDoublesDetected && (
          <div className="mx-2.5 sm:mx-5 mt-2 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 p-2 sm:p-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 text-[11px] sm:text-xs font-semibold text-amber-800 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {bn
                  ? 'Four-Doubles: ৪টি বা তার বেশি Double Tile! রাউন্ড VOID হতে পারে।'
                  : 'Four-Doubles Rule: 4+ double tiles selected! Round can be marked VOID.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onTriggerFourDoublesVoid(selected)}
              className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold whitespace-nowrap"
            >
              {bn ? 'Void Round' : 'Declare Void'}
            </button>
          </div>
        )}

        {/* 28 Tiles Grid (7x4) */}
        <div className="flex-1 overflow-y-auto px-2 pt-2.5 pb-1.5 sm:p-4">
          <div className="grid grid-cols-7 gap-1 sm:gap-2.5 justify-items-center">
            {ALL_28_DOMINO_TILES.map((tile) => {
              const owner = claimedTiles[tile.id];
              return (
                <DominoTileSvg
                  key={tile.id}
                  tile={tile}
                  selected={selected.includes(tile.id)}
                  claimedByLabel={owner ? `P${owner.slotIndex + 1}` : undefined}
                  onClick={() => toggleTile(tile.id)}
                />
              );
            })}
          </div>
        </div>

        {/* Live Pips Summary Bar + Selected Tile Chips + Validation Alert */}
        <div className="px-2.5 sm:px-5 py-1.5 sm:py-2 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/70 flex flex-col gap-1 shrink-0">
          <div className="flex items-center justify-between gap-2 min-h-[24px]">
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[11px] sm:text-xs font-bold text-slate-600 dark:text-slate-300">
                Selected Pips:
              </span>
              <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-xs sm:text-sm font-black tabular-score">
                {totalPoints} pts
              </span>
              {selected.length > 0 && (
                <span className="text-[10px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 tabular-score">
                  ({selected.length})
                </span>
              )}
            </div>

            {selected.length > 0 ? (
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0 py-0.5">
                {selected.map((tileId) => {
                  const tile = getTileById(tileId);
                  if (!tile) return null;
                  return (
                    <button
                      key={`chip-${tileId}`}
                      type="button"
                      onClick={() => toggleTile(tileId)}
                      title={bn ? 'সরাতে ট্যাপ করুন' : 'Tap to remove tile'}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/70 text-indigo-900 dark:text-indigo-200 text-[10px] sm:text-[11px] font-extrabold tabular-score whitespace-nowrap shrink-0 hover:bg-rose-50 hover:border-rose-300 dark:hover:bg-rose-950/50 transition-colors"
                    >
                      <span>
                        {tile.a}|{tile.b}
                      </span>
                      <span className="text-amber-600 dark:text-amber-400">·{tile.value}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <span className="text-[10px] sm:text-xs text-slate-400 dark:text-slate-500 truncate">
                {bn
                  ? `গুটি ট্যাপ করুন · Hold সীমা ≤ ${holdThreshold} পয়েন্ট`
                  : `Tap tiles above · Hold limit ≤ ${holdThreshold} pts`}
              </span>
            )}
          </div>

          {pickerAlert && (
            <div
              role="alert"
              className="rounded-lg border border-rose-400 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/80 px-2.5 py-1.5 text-[10.5px] sm:text-xs font-bold text-rose-800 dark:text-rose-200 flex items-start gap-1.5 shadow-2xs"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span>{pickerAlert}</span>
            </div>
          )}
        </div>

        {/* STRICT BOTTOM 4-BUTTON ORDER: 1. Clear | 2. MIT | 3. Hold | 4. Point */}
        <div className="px-2 sm:px-5 py-2 sm:py-3 border-t border-sky-200/80 dark:border-slate-800 glass-pastel-sky grid grid-cols-4 gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleClearClick}
            className="min-h-[38px] sm:min-h-[42px] px-1.5 sm:px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1 shadow-2xs active:scale-[0.98] transition-all whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>Clear</span>
          </button>

          <button
            type="button"
            aria-disabled={isMitLocked}
            onClick={handleMitClick}
            className={`min-h-[38px] sm:min-h-[42px] px-1.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-black inline-flex items-center justify-center gap-1 shadow-xs transition-all whitespace-nowrap ${
              isMitLocked
                ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-300 dark:border-slate-700 cursor-not-allowed opacity-75'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white active:scale-[0.98]'
            }`}
          >
            {isMitLocked ? <Lock className="w-3.5 h-3.5 shrink-0" /> : <Sparkles className="w-3.5 h-3.5 shrink-0" />}
            <span>MIT</span>
          </button>

          <button
            type="button"
            aria-disabled={isHoldLocked}
            onClick={handleHoldClick}
            className={`min-h-[38px] sm:min-h-[42px] px-1.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-black inline-flex items-center justify-center gap-1 shadow-xs transition-all whitespace-nowrap ${
              isHoldLocked
                ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-300 dark:border-slate-700 cursor-not-allowed opacity-75'
                : 'bg-amber-500 hover:bg-amber-600 text-slate-950 active:scale-[0.98]'
            }`}
          >
            {isHoldLocked ? <Lock className="w-3.5 h-3.5 shrink-0" /> : <Hand className="w-3.5 h-3.5 shrink-0" />}
            <span>Hold</span>
          </button>

          <button
            type="button"
            aria-disabled={isPointLocked}
            onClick={handleConfirmPointClick}
            className={`min-h-[38px] sm:min-h-[42px] px-1.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-black inline-flex items-center justify-center gap-1 shadow-xs transition-all whitespace-nowrap ${
              isPointLocked
                ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-300 dark:border-slate-700 cursor-not-allowed opacity-75'
                : 'bg-blue-600 hover:bg-blue-700 text-white active:scale-[0.98]'
            }`}
          >
            {isPointLocked ? <Lock className="w-3.5 h-3.5 shrink-0" /> : <Check className="w-3.5 h-3.5 shrink-0" />}
            <span>Point</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
