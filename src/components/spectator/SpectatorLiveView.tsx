import React, { useEffect, useState } from 'react';
import { ArrowLeft, Eye, Radio, Trophy } from 'lucide-react';
import { subscribeSingleLiveShare } from '../../services/firestoreSync';
import { Language, LiveShareSnapshot, MatchRecord } from '../../types/domino';
import { BrandLogo } from '../common/BrandLogo';

interface SpectatorLiveViewProps {
  language: Language;
  shareId: string;
  localFallbackMatch?: MatchRecord | null;
  onExitSpectator: () => void;
}

export const SpectatorLiveView: React.FC<SpectatorLiveViewProps> = ({
  language,
  shareId,
  localFallbackMatch,
  onExitSpectator,
}) => {
  const bn = language === 'bn';
  const [snapshot, setSnapshot] = useState<LiveShareSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const unsub = subscribeSingleLiveShare(shareId, (data) => {
      setSnapshot(data);
      setLoading(false);
    });
    return () => unsub();
  }, [shareId]);

  const effectiveView: LiveShareSnapshot | null =
    snapshot ||
    (localFallbackMatch
      ? {
          shareId,
          ownerId: localFallbackMatch.userId,
          matchId: localFallbackMatch.matchId,
          matchTitle: localFallbackMatch.matchTitle,
          matchType: localFallbackMatch.matchType,
          roundNumber: Math.max(1, localFallbackMatch.rounds.length + 1),
          status: localFallbackMatch.currentStatus === 'completed' ? 'completed' : 'live',
          isPublic: true,
          viewerCount: localFallbackMatch.viewerCount || 1,
          players: localFallbackMatch.players.map((p) => ({
            slotIndex: p.slotIndex,
            playerName: p.playerName,
            totalPoints: p.totalPoints,
            rank: p.rank,
            mitCount: p.mitCount,
            holdCount: p.holdCount,
            startCount: p.startCount,
            isCurrentStarter: p.slotIndex === localFallbackMatch.currentStarterIndex,
            teamName: p.teamName,
          })),
          updatedAtIso: localFallbackMatch.updatedAtIso,
        }
      : null);

  return (
    <div className="max-w-4xl mx-auto space-y-3 sm:space-y-4 w-full min-w-0">
      <div className="rounded-2xl glass-pastel-sky text-slate-900 dark:text-white border border-sky-200/80 dark:border-slate-800 p-3 sm:p-4 shadow-md overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo size="md" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold inline-flex items-center gap-1">
                  <Radio className="w-3 h-3" />
                  LIVE SPECTATOR
                </span>
                <span className="text-[11px] text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" />
                  {effectiveView?.viewerCount ?? 1} {bn ? 'দর্শক' : 'Viewers'}
                </span>
              </div>
              <h1 className="text-base sm:text-xl font-extrabold mt-0.5 truncate">
                {effectiveView?.matchTitle || (bn ? 'লাইভ ম্যাচ লোড হচ্ছে...' : 'Loading Live Match...')}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={onExitSpectator}
            className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {bn ? 'হোমে ফিরে যান' : 'Exit Spectator'}
          </button>
        </div>
      </div>

      {loading && !effectiveView ? (
        <div className="rounded-2xl glass-panel border border-slate-200/70 dark:border-slate-800/70 p-6 sm:p-8 text-center text-slate-600 dark:text-slate-300 text-sm">
          {bn ? 'লাইভ ডেটা সংযোগ করা হচ্ছে...' : 'Connecting to real-time scoreboard stream...'}
        </div>
      ) : !effectiveView ? (
        <div className="rounded-2xl glass-panel border border-rose-200/70 dark:border-slate-800/70 p-6 sm:p-8 text-center space-y-2">
          <Trophy className="w-9 h-9 text-slate-400 mx-auto" />
          <p className="font-bold text-slate-900 dark:text-white text-sm">
            {bn ? 'এই লাইভ শেয়ার লিংকটি পাওয়া যায়নি।' : 'Live Spectator Broadcast Not Found'}
          </p>
          <p className="text-xs text-slate-500">Share ID: {shareId}</p>
        </div>
      ) : (
        <div className="rounded-2xl glass-panel border border-purple-200/70 dark:border-slate-800/70 p-3 sm:p-4 shadow-sm space-y-2.5 overflow-hidden">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-600 dark:text-slate-400">
            <span>Round {effectiveView.roundNumber}</span>
            <span>Status: {effectiveView.status.toUpperCase()}</span>
          </div>

          <div className="space-y-2.5 sm:space-y-3">
            {[...effectiveView.players]
              .sort((a, b) => a.totalPoints - b.totalPoints)
              .map((p, idx) => {
                const rowTints = [
                  'glass-pastel-sky border-sky-200/80 dark:border-slate-800',
                  'glass-pastel-emerald border-emerald-200/80 dark:border-slate-800',
                  'glass-pastel-amber border-amber-200/80 dark:border-slate-800',
                  'glass-pastel-purple border-purple-200/80 dark:border-slate-800',
                ];
                return (
                <div
                  key={p.slotIndex}
                  className={`rounded-xl border p-3.5 sm:p-4 flex items-center justify-between gap-3 sm:gap-4 ${rowTints[idx % 4]}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-lg font-black tabular-nums text-slate-900 dark:text-white w-7 shrink-0">
                      {p.rank > 0 ? `#${p.rank}` : ''}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-base text-slate-900 dark:text-white truncate">
                          {p.playerName}
                        </span>
                        {p.teamName && (
                          <span className="text-xs text-slate-600 dark:text-slate-400">({p.teamName})</span>
                        )}
                        {p.isCurrentStarter && (
                          <span className="px-1.5 py-0.5 rounded bg-blue-600 text-white text-[10px] font-bold">
                            STARTER
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        MIT: {p.mitCount} · Hold: {p.holdCount} · Starts: {p.startCount}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-2xl font-black tabular-nums text-slate-900 dark:text-white">
                      {p.totalPoints}
                    </span>
                    <span className="text-xs text-slate-600 dark:text-slate-400 ml-1">pts</span>
                  </div>
                </div>
                );
              })}
          </div>

          <p className="text-center text-xs text-slate-500 dark:text-slate-400 pt-2">
            {bn
              ? 'দর্শক মোডে কোনো স্কোর পরিবর্তন বা এডিট করা যায় না।'
              : 'Read-only live spectator feed. Scoring controls are disabled.'}
          </p>
        </div>
      )}
    </div>
  );
};
