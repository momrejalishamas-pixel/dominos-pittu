import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import confetti from 'canvas-confetti';
import { Award, CheckCircle2, RotateCcw, Scale, Share2, Sparkles, Trophy, X } from 'lucide-react';
import { isTeamCategory } from '../../engine/scoringEngine';
import { t } from '../../i18n/translations';
import { Language, MatchRecord } from '../../types/domino';

interface WinCelebrationModalProps {
  isOpen: boolean;
  language: Language;
  match: MatchRecord;
  onClose: () => void;
  onReviewScores: () => void;
  onShare: () => void;
  onNewMatch: () => void;
}

export const WinCelebrationModal: React.FC<WinCelebrationModalProps> = ({
  isOpen,
  language,
  match,
  onClose,
  onReviewScores,
  onShare,
  onNewMatch,
}) => {
  const dict = t(language);
  const bn = language === 'bn';
  const res = match.finalResults;

  useEffect(() => {
    if (!isOpen || !res) return;

    const colors = ['#FBBF24', '#10B981', '#38BDF8', '#F43F5E', '#A855F7', '#FFFFFF'];
    const fire = (opts: confetti.Options) => {
      try {
        confetti({
          zIndex: 150,
          colors,
          disableForReducedMotion: true,
          ...opts,
        });
      } catch {
        // Ignore confetti errors in headless browsers
      }
    };

    // Initial celebratory firework burst
    fire({ particleCount: 70, spread: 80, startVelocity: 42, origin: { x: 0.5, y: 0.55 } });

    const timers: ReturnType<typeof setTimeout>[] = [
      setTimeout(() => fire({ particleCount: 45, angle: 60, spread: 60, startVelocity: 45, origin: { x: 0.15, y: 0.65 } }), 250),
      setTimeout(() => fire({ particleCount: 45, angle: 120, spread: 60, startVelocity: 45, origin: { x: 0.85, y: 0.65 } }), 450),
      setTimeout(() => fire({ particleCount: 60, spread: 100, startVelocity: 38, origin: { x: 0.3, y: 0.3 } }), 850),
      setTimeout(() => fire({ particleCount: 60, spread: 100, startVelocity: 38, origin: { x: 0.7, y: 0.3 } }), 1150),
      setTimeout(() => fire({ particleCount: 75, spread: 110, startVelocity: 44, origin: { x: 0.5, y: 0.25 } }), 1550),
    ];

    return () => {
      timers.forEach((id) => clearTimeout(id));
    };
  }, [isOpen, res]);

  if (!isOpen || !res) return null;

  const isTeam = isTeamCategory(match.matchType);
  const headlineTitle = isTeam
    ? res.winningTeamName || res.winningTeam || 'Winning Team'
    : res.winnerNames[0] || '1st Place Winner';

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl bg-slate-900 text-slate-100 border-2 border-amber-400/70 shadow-2xl overflow-hidden flex flex-col">
        {/* Compact Celebration Header with Sparkle Glow */}
        <div className="relative px-3.5 pt-2.5 pb-2 text-center bg-gradient-to-b from-amber-950/40 via-slate-800/95 to-slate-900 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-2.5 right-2.5 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Close win celebration"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="mx-auto w-10 h-10 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.45)] animate-pulse">
            <Trophy className="w-5 h-5" />
          </div>

          <div className="mt-1 flex items-center justify-center gap-1 text-[10px] font-black uppercase tracking-widest text-amber-400">
            <Sparkles className="w-3 h-3" />
            <span>
              {isTeam
                ? match.isGrandFinale
                  ? bn
                    ? '২×২ গ্র্যান্ড ফিনালে চ্যাম্পিয়ন'
                    : '2×2 GRAND FINALE CHAMPION'
                  : bn
                  ? '২×২ টিম ম্যাচ বিজয়ী'
                  : '2×2 TEAM MATCH WINNER'
                : match.isGrandFinale
                ? bn
                  ? 'গ্র্যান্ড ফিনালে চ্যাম্পিয়ন'
                  : 'GRAND FINALE CHAMPION'
                : bn
                ? 'অভিনন্দন · ম্যাচ বিজয়ী'
                : 'CONGRATULATIONS · WINNER'}
            </span>
            <Sparkles className="w-3 h-3" />
          </div>

          <h2 className="mt-0.5 text-xl sm:text-2xl font-extrabold text-amber-300 leading-tight truncate px-6">
            {headlineTitle}
          </h2>
          <p className="mt-0.5 text-[10.5px] sm:text-xs text-slate-300 truncate">
            {isTeam
              ? `${res.winningTeamName} (${res.winningTeam === 'Team A' ? res.teamATotal : res.teamBTotal} pts) vs ${res.losingTeamName} (${res.winningTeam === 'Team A' ? res.teamBTotal : res.teamATotal} pts) · ${match.rounds.length} Rounds`
              : `1st: ${res.winnerNames[0]} · 2nd: ${res.winnerNames[1]} · ${match.rounds.length} Rounds (${match.targetPoints} pts)`}
          </p>
        </div>

        {/* All 4 Players' Final Status Visible Together Without Scrolling */}
        <div className="px-3 sm:px-4 pb-2.5 space-y-1.5 shrink-0">
          {res.rankings.map((r) => {
            const isWin = isTeam
              ? res.winnerIds.includes(r.playerId)
              : r.rank === 1 || r.rank === 2;
            const statusText = isTeam
              ? res.winnerIds.includes(r.playerId)
                ? bn
                  ? 'বিজয়ী'
                  : 'Winner'
                : bn
                ? 'পরাজিত'
                : 'Loser'
              : r.rank === 1
              ? bn
                ? '১ম · বিজয়ী'
                : '1st · Winner'
              : r.rank === 2
              ? bn
                ? '২য় · বিজয়ী'
                : '2nd · Winner'
              : res.isJointThird
              ? bn
                ? 'যৌথ ৩য়'
                : 'Joint 3rd'
              : `${r.rank === 3 ? (bn ? '৩য়' : '3rd') : bn ? '৪র্থ' : '4th'} · ${
                  bn ? 'পরাজিত' : 'Loser'
                }`;

            return (
              <div
                key={r.playerId}
                className={`rounded-xl border px-2.5 py-1.5 flex items-center justify-between gap-2 ${
                  r.rank === 1
                    ? 'border-amber-400/80 bg-amber-500/15'
                    : isWin
                    ? 'border-emerald-500/50 bg-emerald-500/10'
                    : 'border-slate-700/80 bg-slate-800/55'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black tabular-score shrink-0 ${
                      r.rank === 1
                        ? 'bg-amber-400 text-slate-950'
                        : r.rank === 2
                        ? 'bg-slate-200 text-slate-900'
                        : 'bg-slate-700 text-slate-100'
                    }`}
                  >
                    #{r.rank}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-white truncate leading-tight">
                      {r.playerName}
                      {r.teamName ? ` · ${r.teamName}` : ''}
                    </div>
                    <div className="text-[9.5px] sm:text-[10.5px] text-slate-400 tabular-score leading-tight truncate">
                      MIT:{r.mitCount} · Hold:{r.holdCount} · Start:{r.startCount} · RP:
                      {r.rankingPoints.toFixed(2)}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-xs sm:text-sm font-black tabular-score text-white leading-tight">
                    {r.totalPoints} pts
                  </div>
                  <div
                    className={`text-[9.5px] sm:text-[10.5px] font-bold leading-tight ${
                      isWin ? 'text-emerald-300' : 'text-slate-400'
                    }`}
                  >
                    {statusText}
                  </div>
                </div>
              </div>
            );
          })}

          {res.tieBreakerRoundsPlayed > 0 && (
            <div className="rounded-lg border border-amber-500/30 bg-slate-950/60 px-2.5 py-1 text-[10px] text-amber-200 flex items-center justify-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>
                {bn
                  ? `${res.tieBreakerRoundsPlayed}টি টাই-ব্রেকার রাউন্ডের পর ফলাফল নির্ধারিত`
                  : `Resolved after ${res.tieBreakerRoundsPlayed} Tie-Breaker round(s)`}
              </span>
            </div>
          )}
        </div>

        {/* Compact Bottom Actions */}
        <div className="px-3 sm:px-4 py-2.5 bg-slate-950 border-t border-slate-800 space-y-1.5 shrink-0">
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={onReviewScores}
              className="inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10.5px] sm:text-xs font-semibold text-slate-200 whitespace-nowrap"
            >
              <Scale className="w-3 h-3 shrink-0" />
              <span>{bn ? 'স্কোর' : 'Review'}</span>
            </button>
            <div className="inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-[10.5px] sm:text-xs font-semibold text-emerald-300 whitespace-nowrap">
              <CheckCircle2 className="w-3 h-3 shrink-0" />
              <span>{bn ? 'সেভড ✓' : 'Saved ✓'}</span>
            </div>
            <button
              type="button"
              onClick={onShare}
              className="inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10.5px] sm:text-xs font-semibold text-slate-200 whitespace-nowrap"
            >
              <Share2 className="w-3 h-3 shrink-0" />
              <span>{bn ? 'শেয়ার' : 'Share'}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onNewMatch}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-extrabold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {dict.actions.newMatch}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
