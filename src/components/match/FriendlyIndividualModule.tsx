import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { Globe, Play, RotateCcw, Sparkles, Users } from 'lucide-react';
import { Language, MatchRecord } from '../../types/domino';
import { OnlineFriendlyRoomView } from './OnlineFriendlyRoomView';

export type FriendlyMatchMode = '1v1v1v1' | '2x2';

interface FriendlyIndividualModuleProps {
  language: Language;
  initialMode?: FriendlyMatchMode;
  initialOnlineRoomCode?: string | null;
  user: User | null;
  defaultHoldThreshold: 5 | 7 | 10;
  matches: MatchRecord[];
  onStartFriendlyIndividual: (
    playerNames: [string, string, string, string],
    holdThreshold: 5 | 7 | 10,
    customLabel?: string
  ) => void;
  onStartFriendly2x2: (
    teamAName: string,
    teamBName: string,
    p1: string,
    p2: string,
    p3: string,
    p4: string,
    holdThreshold?: 5 | 7 | 10
  ) => void;
  onOpenMatchInScoreboard: (matchId: string) => void;
  onRequestGoogleSignIn: () => Promise<void>;
  onSaveCompletedOnlineMatch: (match: MatchRecord) => void;
  onNotify: (msg: string) => void;
  onTileTapSound?: () => void;
  onRoundEndSound?: () => void;
  onVictorySound?: () => void;
}

const PLAYER_SLOTS = [
  {
    index: 0,
    shortLabel: 'P1',
    badgeClass: 'bg-blue-600 text-white',
    cardClass:
      'border-sky-200/90 dark:border-sky-800/80 bg-gradient-to-br from-sky-50/80 to-white/80 dark:from-sky-950/35 dark:to-slate-900/70',
    ringClass: 'focus:border-blue-500 focus:ring-blue-500/20',
  },
  {
    index: 1,
    shortLabel: 'P2',
    badgeClass: 'bg-emerald-600 text-white',
    cardClass:
      'border-emerald-200/90 dark:border-emerald-800/80 bg-gradient-to-br from-emerald-50/80 to-white/80 dark:from-emerald-950/35 dark:to-slate-900/70',
    ringClass: 'focus:border-emerald-500 focus:ring-emerald-500/20',
  },
  {
    index: 2,
    shortLabel: 'P3',
    badgeClass: 'bg-amber-500 text-slate-950',
    cardClass:
      'border-amber-200/90 dark:border-amber-800/80 bg-gradient-to-br from-amber-50/80 to-white/80 dark:from-amber-950/35 dark:to-slate-900/70',
    ringClass: 'focus:border-amber-500 focus:ring-amber-500/20',
  },
  {
    index: 3,
    shortLabel: 'P4',
    badgeClass: 'bg-purple-600 text-white',
    cardClass:
      'border-purple-200/90 dark:border-purple-800/80 bg-gradient-to-br from-purple-50/80 to-white/80 dark:from-purple-950/35 dark:to-slate-900/70',
    ringClass: 'focus:border-purple-500 focus:ring-purple-500/20',
  },
] as const;

export const FriendlyIndividualModule: React.FC<FriendlyIndividualModuleProps> = ({
  language,
  initialMode = '1v1v1v1',
  initialOnlineRoomCode = null,
  user,
  defaultHoldThreshold,
  matches,
  onStartFriendlyIndividual,
  onStartFriendly2x2,
  onOpenMatchInScoreboard,
  onRequestGoogleSignIn,
  onSaveCompletedOnlineMatch,
  onNotify,
  onTileTapSound,
  onRoundEndSound,
  onVictorySound,
}) => {
  const bn = language === 'bn';
  const [mode, setMode] = useState<FriendlyMatchMode>(initialMode);
  const [individualPlayType, setIndividualPlayType] = useState<'offline' | 'online'>(() => {
    if (initialOnlineRoomCode) return 'online';
    try {
      const saved = window.localStorage.getItem('dp_friendly_play_type_v1');
      if (saved === 'offline' || saved === 'online') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'offline';
  });

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (initialOnlineRoomCode) {
      setMode('1v1v1v1');
      setIndividualPlayType('online');
    }
  }, [initialOnlineRoomCode]);

  useEffect(() => {
    try {
      window.localStorage.setItem('dp_friendly_play_type_v1', individualPlayType);
    } catch {
      // Ignore storage errors
    }
  }, [individualPlayType]);

  // 1v1v1v1 Individual Friendly state
  const [p1, setP1] = useState('Player 1');
  const [p2, setP2] = useState('Player 2');
  const [p3, setP3] = useState('Player 3');
  const [p4, setP4] = useState('Player 4');
  const [matchLabel, setMatchLabel] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // 2x2 Friendly Team state
  const [fTeamA, setFTeamA] = useState('Team Royal');
  const [fTeamB, setFTeamB] = useState('Team Falcon');
  const [fp1, setFp1] = useState('Player 1');
  const [fp2, setFp2] = useState('Player 2');
  const [fp3, setFp3] = useState('Player 3');
  const [fp4, setFp4] = useState('Player 4');
  const [teamFormError, setTeamFormError] = useState<string | null>(null);

  const recentFriendlyMatches = useMemo(() => {
    const targetType = mode === '1v1v1v1' ? 'individual' : 'team_friendly';
    return matches.filter((m) => m.matchType === targetType).slice(0, 6);
  }, [matches, mode]);

  const values = [p1, p2, p3, p4];
  const setters = [setP1, setP2, setP3, setP4];

  const handleResetDefaults = () => {
    if (mode === '1v1v1v1') {
      setP1('Player 1');
      setP2('Player 2');
      setP3('Player 3');
      setP4('Player 4');
      setMatchLabel('');
      setFormError(null);
    } else {
      setFTeamA('Team Royal');
      setFTeamB('Team Falcon');
      setFp1('Player 1');
      setFp2('Player 2');
      setFp3('Player 3');
      setFp4('Player 4');
      setTeamFormError(null);
    }
  };

  const handleLaunchIndividual = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = values.map((v, i) => v.trim() || `Player ${i + 1}`) as [
      string,
      string,
      string,
      string,
    ];

    const normalized = cleaned.map((name) => name.toLowerCase());
    if (new Set(normalized).size !== 4) {
      setFormError(
        bn
          ? 'চারজন খেলোয়াড়ের নাম আলাদা হতে হবে।'
          : 'All 4 player names must be distinct.'
      );
      return;
    }

    setFormError(null);
    onStartFriendlyIndividual(cleaned, defaultHoldThreshold, matchLabel.trim() || undefined);
  };

  const handleLaunch2x2 = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTeamA = fTeamA.trim() || 'Team A';
    const cleanTeamB = fTeamB.trim() || 'Team B';
    const cleanP1 = fp1.trim() || 'Player 1';
    const cleanP2 = fp2.trim() || 'Player 2';
    const cleanP3 = fp3.trim() || 'Player 3';
    const cleanP4 = fp4.trim() || 'Player 4';

    if (cleanTeamA.toLowerCase() === cleanTeamB.toLowerCase()) {
      setTeamFormError(
        bn
          ? 'Team A এবং Team B-এর নাম আলাদা হতে হবে।'
          : 'Team A and Team B names must be different.'
      );
      return;
    }

    const playerSet = new Set([cleanP1, cleanP2, cleanP3, cleanP4].map((n) => n.toLowerCase()));
    if (playerSet.size !== 4) {
      setTeamFormError(
        bn
          ? 'চারজন খেলোয়াড়ের নাম আলাদা হতে হবে।'
          : 'All 4 player names must be distinct.'
      );
      return;
    }

    setTeamFormError(null);
    onStartFriendly2x2(
      cleanTeamA,
      cleanTeamB,
      cleanP1,
      cleanP2,
      cleanP3,
      cleanP4,
      defaultHoldThreshold
    );
  };

  return (
    <div className="w-full max-w-xl mx-auto space-y-2 sm:space-y-3 min-w-0">
      {/* Compact Header + Mode Switcher */}
      <section className="rounded-2xl glass-panel border border-sky-200/80 dark:border-slate-800/80 shadow-sm p-2 sm:p-3 space-y-1.5 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
            <h1 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-tight truncate">
              {bn ? 'ফ্রেন্ডলি ম্যাচ সেটআপ' : 'Friendly Match Setup'}
            </h1>
          </div>

          <button
            type="button"
            onClick={handleResetDefaults}
            className="h-6 sm:h-7 px-2 rounded-lg border border-sky-200 dark:border-slate-700 bg-white/85 dark:bg-slate-900/85 text-[10.5px] font-bold text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{bn ? 'রিসেট' : 'Reset'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 bg-slate-100/90 dark:bg-slate-950/85 p-0.5 rounded-xl border border-sky-200/70 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode('1v1v1v1');
              setFormError(null);
            }}
            className={`h-7 sm:h-8 px-2 rounded-lg text-[11px] sm:text-xs font-extrabold transition-all truncate ${
              mode === '1v1v1v1'
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800'
            }`}
          >
            {bn ? '1v1v1v1 ফ্রেন্ডলি ম্যাচ' : '1v1v1v1 Friendly'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('2x2');
              setTeamFormError(null);
            }}
            className={`h-7 sm:h-8 px-2 rounded-lg text-[11px] sm:text-xs font-extrabold transition-all truncate ${
              mode === '2x2'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800'
            }`}
          >
            {bn ? '২×২ ফ্রেন্ডলি টিম' : '2×2 Friendly Team'}
          </button>
        </div>
      </section>

      {mode === '1v1v1v1' ? (
        <div className="space-y-2 min-w-0">
          {/* Compact Offline Scoreboard vs Online 4-Friend Room Switch */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-sky-200/80 dark:border-slate-800 p-0.5">
            <button
              type="button"
              onClick={() => setIndividualPlayType('offline')}
              className={`h-7 px-2 rounded-lg text-[11px] font-extrabold inline-flex items-center justify-center gap-1 transition-all truncate ${
                individualPlayType === 'offline'
                  ? 'bg-slate-900 dark:bg-sky-600 text-white shadow-2xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Users className="w-3 h-3 shrink-0" />
              <span className="truncate">{bn ? 'অফলাইন বোর্ড' : 'Offline Board'}</span>
            </button>
            <button
              type="button"
              onClick={() => setIndividualPlayType('online')}
              className={`h-7 px-2 rounded-lg text-[11px] font-extrabold inline-flex items-center justify-center gap-1 transition-all truncate ${
                individualPlayType === 'online'
                  ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-2xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Globe className="w-3 h-3 shrink-0" />
              <span className="truncate">{bn ? 'কাস্টম রুম' : 'Custom Room'}</span>
            </button>
          </div>

          {individualPlayType === 'online' ? (
            <OnlineFriendlyRoomView
              language={language}
              user={user}
              defaultHoldThreshold={defaultHoldThreshold}
              initialRoomCode={initialOnlineRoomCode}
              onRequestGoogleSignIn={onRequestGoogleSignIn}
              onSaveCompletedOnlineMatch={onSaveCompletedOnlineMatch}
              onNotify={onNotify}
              onTileTapSound={onTileTapSound}
              onRoundEndSound={onRoundEndSound}
              onVictorySound={onVictorySound}
            />
          ) : (
            /* Slim 1v1v1v1 4-Player Form */
            <form
              onSubmit={handleLaunchIndividual}
              className="rounded-2xl glass-panel border border-sky-200/80 dark:border-slate-800/80 shadow-md p-2 sm:p-3.5 space-y-2 min-w-0"
            >
              <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                {PLAYER_SLOTS.map((slot) => (
                  <div
                    key={slot.index}
                    className={`rounded-xl border p-1.5 sm:p-2 space-y-1 shadow-2xs ${slot.cardClass}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`px-1.5 py-0.2 rounded text-[9px] font-black tracking-wide leading-tight ${slot.badgeClass}`}
                      >
                        {slot.shortLabel}
                      </span>
                      <span className="text-[9.5px] font-semibold text-slate-500 dark:text-slate-400">
                        Player {slot.index + 1}
                      </span>
                    </div>
                    <input
                      type="text"
                      value={values[slot.index]}
                      onChange={(e) => {
                        setters[slot.index](e.target.value);
                        if (formError) setFormError(null);
                      }}
                      onFocus={(e) => e.target.select()}
                      maxLength={32}
                      placeholder={`Player ${slot.index + 1}`}
                      className={`w-full h-7 sm:h-8 rounded-lg border border-slate-300/90 dark:border-slate-700 bg-white/95 dark:bg-slate-950 px-2 text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-2 ${slot.ringClass}`}
                    />
                  </div>
                ))}
              </div>

              <input
                type="text"
                value={matchLabel}
                onChange={(e) => setMatchLabel(e.target.value)}
                maxLength={48}
                placeholder={
                  bn ? 'ম্যাচের নাম (ঐচ্ছিক)' : 'Match Label (Optional)'
                }
                className="w-full h-7 sm:h-8 rounded-lg border border-slate-300/90 dark:border-slate-700 bg-white/90 dark:bg-slate-950 px-2.5 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-blue-500"
              />

              {formError && (
                <div className="rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                className="w-full h-8 sm:h-9 px-3 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:opacity-95 active:scale-[0.99] transition-all text-white text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>
                  {bn
                    ? 'স্কোরবোর্ডে 1v1v1v1 ম্যাচ শুরু করুন'
                    : 'Start 1v1v1v1 Friendly Match'}
                </span>
              </button>
            </form>
          )}
        </div>
      ) : (
        /* Slim 2x2 Friendly Team Form */
        <form
          onSubmit={handleLaunch2x2}
          className="rounded-2xl glass-panel border border-emerald-200/80 dark:border-slate-800/80 shadow-md p-2 sm:p-3.5 space-y-2 min-w-0"
        >
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
            <div className="rounded-xl border border-sky-200/90 dark:border-sky-800/80 bg-gradient-to-br from-sky-50/80 to-white/80 dark:from-sky-950/35 dark:to-slate-900/70 p-1.5 sm:p-2 space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className="px-1.5 py-0.2 rounded bg-blue-600 text-white text-[9px] font-black tracking-wide leading-tight">
                  TEAM A
                </span>
                <span className="text-[9px] font-bold text-sky-700 dark:text-sky-300">
                  P1 + P3
                </span>
              </div>
              <input
                type="text"
                value={fTeamA}
                onChange={(e) => {
                  setFTeamA(e.target.value);
                  if (teamFormError) setTeamFormError(null);
                }}
                onFocus={(e) => e.target.select()}
                placeholder="Team A Name"
                className="w-full h-7 sm:h-8 rounded-lg border border-sky-300/80 dark:border-slate-700 bg-white/95 dark:bg-slate-950 px-2 text-xs font-extrabold text-slate-900 dark:text-white outline-none focus:border-blue-500"
              />
              <input
                type="text"
                value={fp1}
                onChange={(e) => {
                  setFp1(e.target.value);
                  if (teamFormError) setTeamFormError(null);
                }}
                onFocus={(e) => e.target.select()}
                placeholder="Player 1"
                className="w-full h-7 sm:h-8 rounded-lg border border-slate-300/85 dark:border-slate-700 bg-white/95 dark:bg-slate-950 px-2 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-blue-500"
              />
              <input
                type="text"
                value={fp3}
                onChange={(e) => {
                  setFp3(e.target.value);
                  if (teamFormError) setTeamFormError(null);
                }}
                onFocus={(e) => e.target.select()}
                placeholder="Player 3"
                className="w-full h-7 sm:h-8 rounded-lg border border-slate-300/85 dark:border-slate-700 bg-white/95 dark:bg-slate-950 px-2 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-blue-500"
              />
            </div>

            <div className="rounded-xl border border-emerald-200/90 dark:border-emerald-800/80 bg-gradient-to-br from-emerald-50/80 to-white/80 dark:from-emerald-950/35 dark:to-slate-900/70 p-1.5 sm:p-2 space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className="px-1.5 py-0.2 rounded bg-emerald-600 text-white text-[9px] font-black tracking-wide leading-tight">
                  TEAM B
                </span>
                <span className="text-[9px] font-bold text-emerald-700 dark:text-emerald-300">
                  P2 + P4
                </span>
              </div>
              <input
                type="text"
                value={fTeamB}
                onChange={(e) => {
                  setFTeamB(e.target.value);
                  if (teamFormError) setTeamFormError(null);
                }}
                onFocus={(e) => e.target.select()}
                placeholder="Team B Name"
                className="w-full h-7 sm:h-8 rounded-lg border border-emerald-300/80 dark:border-slate-700 bg-white/95 dark:bg-slate-950 px-2 text-xs font-extrabold text-slate-900 dark:text-white outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                value={fp2}
                onChange={(e) => {
                  setFp2(e.target.value);
                  if (teamFormError) setTeamFormError(null);
                }}
                onFocus={(e) => e.target.select()}
                placeholder="Player 2"
                className="w-full h-7 sm:h-8 rounded-lg border border-slate-300/85 dark:border-slate-700 bg-white/95 dark:bg-slate-950 px-2 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                value={fp4}
                onChange={(e) => {
                  setFp4(e.target.value);
                  if (teamFormError) setTeamFormError(null);
                }}
                onFocus={(e) => e.target.select()}
                placeholder="Player 4"
                className="w-full h-7 sm:h-8 rounded-lg border border-slate-300/85 dark:border-slate-700 bg-white/95 dark:bg-slate-950 px-2 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {teamFormError && (
            <div className="rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:text-rose-300">
              {teamFormError}
            </div>
          )}

          <button
            type="submit"
            className="w-full h-8 sm:h-9 px-3 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:opacity-95 active:scale-[0.99] transition-all text-white text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 shadow-sm"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>
              {bn
                ? 'স্কোরবোর্ডে ২×২ টিম ম্যাচ শুরু করুন'
                : 'Start 2×2 Friendly Team Match'}
            </span>
          </button>
        </form>
      )}

      {/* Recent Friendly Matches (Compact) */}
      {recentFriendlyMatches.length > 0 && (
        <section className="rounded-2xl glass-panel border border-sky-200/75 dark:border-slate-800/75 shadow-sm p-2 sm:p-3.5 space-y-1.5 min-w-0">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h3 className="text-[10.5px] sm:text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              {mode === '1v1v1v1'
                ? bn
                  ? 'সাম্প্রতিক 1v1v1v1 ম্যাচ'
                  : 'Recent 1v1v1v1 Matches'
                : bn
                ? 'সাম্প্রতিক ২×২ ম্যাচ'
                : 'Recent 2×2 Matches'}
            </h3>
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
              {recentFriendlyMatches.length}
            </span>
          </div>

          <div className="space-y-1">
            {recentFriendlyMatches.map((m) => (
              <div
                key={m.matchId}
                className="rounded-xl border border-sky-200/75 dark:border-slate-800 bg-white/80 dark:bg-slate-950/75 px-2.5 py-1.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold uppercase ${
                        m.currentStatus === 'completed'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                          : 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                      }`}
                    >
                      {m.currentStatus === 'completed'
                        ? bn
                          ? 'সম্পন্ন'
                          : 'Done'
                        : bn
                        ? 'চলমান'
                        : 'Live'}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 tabular-score">
                      {m.matchDate} · R{m.rounds.length}
                    </span>
                    {m.matchTitle && mode === '2x2' && (
                      <span className="text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300 truncate">
                        {m.matchTitle}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-bold text-slate-900 dark:text-white truncate mt-0.5">
                    {m.players.map((p) => `${p.playerName} (${p.totalPoints})`).join(' · ')}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenMatchInScoreboard(m.matchId)}
                  className="h-6 sm:h-7 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                >
                  <Play className="w-3 h-3" />
                  <span>{bn ? 'খুলুন' : 'Open'}</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
