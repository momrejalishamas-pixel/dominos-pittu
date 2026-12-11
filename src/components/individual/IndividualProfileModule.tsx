import React, { useEffect, useMemo, useState } from 'react';
import { GitCompare, Layers, Search, Trophy, User } from 'lucide-react';
import {
  computeMatchRemainingTilesSummary,
  computePlayerCareers,
  isUnplayedBlankMatch,
} from '../../engine/scoringEngine';
import { Language, MatchRecord } from '../../types/domino';
import { CompactSelect } from '../common/CompactSelect';
import { MiniDominoChip } from '../common/MiniDominoChip';

interface IndividualProfileModuleProps {
  language: Language;
  matches: MatchRecord[];
  initialSelectedPlayer?: string;
}

type FormatTab = 'all' | '16' | '12' | '8' | '4';

export const IndividualProfileModule: React.FC<IndividualProfileModuleProps> = ({
  language,
  matches,
  initialSelectedPlayer,
}) => {
  const bn = language === 'bn';
  const careers = useMemo(() => computePlayerCareers(matches), [matches]);

  const [selectedName, setSelectedName] = useState<string>(initialSelectedPlayer || '');
  const [compareName, setCompareName] = useState<string>('');
  const [formatTab, setFormatTab] = useState<FormatTab>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);

  useEffect(() => {
    if (initialSelectedPlayer) {
      setSelectedName(initialSelectedPlayer);
    } else if (!selectedName && careers.length > 0) {
      setSelectedName(careers[0].playerName);
    }
  }, [initialSelectedPlayer, careers, selectedName]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return careers.filter((c) => (!q ? true : c.playerName.toLowerCase().includes(q)));
  }, [careers, searchQuery]);

  const activePlayer = useMemo(
    () => careers.find((c) => c.playerName.toLowerCase() === selectedName.toLowerCase()) || careers[0] || null,
    [careers, selectedName]
  );

  const comparePlayer = useMemo(
    () => (compareName ? careers.find((c) => c.playerName.toLowerCase() === compareName.toLowerCase()) || null : null),
    [careers, compareName]
  );

  const playerMatches = useMemo(() => {
    if (!activePlayer) return [];
    const target = activePlayer.playerName.trim().toLowerCase();
    return matches
      .filter((m) => {
        if (isUnplayedBlankMatch(m)) return false;
        const played = m.players.some((p) => p.playerName.trim().toLowerCase() === target);
        if (!played) return false;
        if (formatTab === 'all') return true;
        const str = `${m.tournamentType || ''} ${m.stageLabel || ''} ${m.scheduleLabel || ''}`.toLowerCase();
        if (formatTab === '16') return str.includes('16') && !str.includes('final');
        if (formatTab === '12') return str.includes('12');
        if (formatTab === '8') return str.includes('8') || str.includes('quarter');
        return m.isGrandFinale || str.includes('semi') || str.includes('final') || !m.tournamentId;
      })
      .sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso));
  }, [matches, activePlayer, formatTab]);

  if (careers.length === 0) {
    return (
      <div className="rounded-xl glass-panel border border-slate-200/70 dark:border-slate-800/70 p-6 text-center space-y-2">
        <User className="w-8 h-8 text-slate-400 mx-auto" />
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
          {bn ? 'খেলোয়াড় প্রোফাইল এখনো খালি' : 'No Individual Player Career Data Yet'}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          {bn
            ? 'একটি ম্যাচ সম্পন্ন হলেই খেলোয়াড়দের ক্যারিয়ার পরিসংখ্যান ও তুলনা এখানে তৈরি হবে।'
            : 'Complete at least one match in Scoreboard to unlock player career stats and comparisons.'}
        </p>
      </div>
    );
  }

  const activeFormatStats = activePlayer
    ? formatTab === 'all'
      ? {
          matches: activePlayer.totalMatches,
          wins: activePlayer.totalWins,
          avgScore: activePlayer.averageScore,
          rankingPoints: activePlayer.rankingPoints,
        }
      : activePlayer.formatBreakdown[`f${formatTab}` as 'f16' | 'f12' | 'f8' | 'f4']
    : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-3 w-full min-w-0">
      {/* Left Compact Player Directory */}
      <div className="lg:col-span-4 min-w-0">
        <div className="rounded-xl glass-panel border border-sky-200/70 dark:border-slate-800/70 p-2 sm:p-3 shadow-sm space-y-2 overflow-hidden">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-blue-600" />
              {bn ? 'খেলোয়াড় তালিকা' : 'Player Directory'} ({careers.length})
            </h2>
            <div className="relative flex-1 max-w-[160px]">
              <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={bn ? 'খুঁজুন...' : 'Filter...'}
                className="w-full h-6 pl-6 pr-2 text-[10.5px] rounded-md border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5 max-h-52 lg:max-h-[460px] overflow-y-auto pr-0.5">
            {filteredList.map((p, idx) => {
              const isSelected = activePlayer?.playerName === p.playerName;
              return (
                <button
                  key={p.playerName}
                  type="button"
                  onClick={() => setSelectedName(p.playerName)}
                  className={`w-full text-left px-2 py-1.5 rounded-lg border transition-colors flex items-center justify-between gap-1.5 min-w-0 ${
                    isSelected
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-white/75 dark:bg-slate-950/70 border-sky-100 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:bg-sky-50/80 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[11px] truncate">
                      {idx + 1}. {p.playerName}
                    </p>
                    <p className={`text-[9.5px] truncate ${isSelected ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>
                      {p.totalMatches}M · {p.totalWins}W · {p.averageScore.toFixed(0)} Avg
                    </p>
                  </div>
                  <span
                    className={`text-[10.5px] font-extrabold tabular-nums shrink-0 ${
                      isSelected ? 'text-white' : 'text-blue-700 dark:text-blue-400'
                    }`}
                  >
                    {p.rankingPoints.toFixed(2)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Compact Profile Detail, Comparison & History */}
      <div className="lg:col-span-8 space-y-2.5 min-w-0 max-w-full">
        {activePlayer && (
          <>
            {/* Player Career Card */}
            <section className="rounded-xl glass-panel border border-emerald-200/70 dark:border-slate-800/70 p-2.5 sm:p-3 shadow-sm overflow-hidden min-w-0 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      {bn ? 'ক্যারিয়ার' : 'Career Profile'}
                    </span>
                    <div className="inline-flex items-center gap-0.5">
                      {activePlayer.last5Form.map((f, idx) => (
                        <span
                          key={idx}
                          className={`w-4 h-4 rounded text-[9px] font-bold inline-flex items-center justify-center ${
                            f === 'W'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {f}
                        </span>
                      ))}
                    </div>
                  </div>
                  <h1 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                    {activePlayer.playerName}
                  </h1>
                </div>
              </div>

              {/* 1-Row Format Tabs */}
              <div className="grid grid-cols-5 gap-1 pt-1 border-t border-slate-200/60 dark:border-slate-800/70">
                {(
                  [
                    { id: 'all', label: bn ? 'সব' : 'All' },
                    { id: '16', label: '16P' },
                    { id: '12', label: '12P' },
                    { id: '8', label: '8P' },
                    { id: '4', label: '4P/Final' },
                  ] as { id: FormatTab; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFormatTab(tab.id)}
                    className={`h-6 px-1 rounded-md text-[10px] font-bold transition-colors whitespace-nowrap truncate ${
                      formatTab === tab.id
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-white/70 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* 4-Column Compact KPI Strip */}
              {activeFormatStats && (
                <div className="grid grid-cols-4 gap-1.5">
                  <div className="rounded-lg glass-pastel-sky border border-sky-200/80 dark:border-slate-800 px-2 py-1.5">
                    <p className="text-[9.5px] text-slate-600 dark:text-slate-400 truncate">{bn ? 'ম্যাচ' : 'Matches'}</p>
                    <p className="text-sm sm:text-base font-black tabular-nums text-slate-900 dark:text-white leading-tight">
                      {activeFormatStats.matches}
                    </p>
                  </div>
                  <div className="rounded-lg glass-pastel-emerald border border-emerald-200/80 dark:border-slate-800 px-2 py-1.5">
                    <p className="text-[9.5px] text-slate-600 dark:text-slate-400 truncate">{bn ? 'জয়' : 'Wins'}</p>
                    <p className="text-sm sm:text-base font-black tabular-nums text-emerald-700 dark:text-emerald-400 leading-tight">
                      {activeFormatStats.wins}
                    </p>
                  </div>
                  <div className="rounded-lg glass-pastel-amber border border-amber-200/80 dark:border-slate-800 px-2 py-1.5">
                    <p className="text-[9.5px] text-slate-600 dark:text-slate-400 truncate">{bn ? 'গড়' : 'Avg Pen'}</p>
                    <p className="text-sm sm:text-base font-black tabular-nums text-slate-900 dark:text-white leading-tight">
                      {activeFormatStats.avgScore.toFixed(1)}
                    </p>
                  </div>
                  <div className="rounded-lg glass-pastel-purple border border-purple-200/80 dark:border-slate-800 px-2 py-1.5">
                    <p className="text-[9.5px] text-slate-600 dark:text-slate-400 truncate">RP</p>
                    <p className="text-sm sm:text-base font-black tabular-nums text-purple-700 dark:text-purple-300 leading-tight">
                      {activeFormatStats.rankingPoints.toFixed(2)}
                    </p>
                  </div>
                </div>
              )}

              {/* 5-Column Micro Specials Strip */}
              <div className="grid grid-cols-5 gap-1 text-[10px]">
                <div className="rounded-md bg-white/75 dark:bg-slate-950/60 border border-sky-200/70 dark:border-slate-800 px-1.5 py-1 text-center">
                  <span className="text-[9px] text-slate-500 block">Win%</span>
                  <span className="font-extrabold tabular-nums text-slate-900 dark:text-white">
                    {activePlayer.winPercentage.toFixed(0)}%
                  </span>
                </div>
                <div className="rounded-md bg-white/75 dark:bg-slate-950/60 border border-emerald-200/70 dark:border-slate-800 px-1.5 py-1 text-center">
                  <span className="text-[9px] text-slate-500 block">Best</span>
                  <span className="font-extrabold tabular-nums text-slate-900 dark:text-white">
                    {activePlayer.bestScore ?? '—'}
                  </span>
                </div>
                <div className="rounded-md bg-white/75 dark:bg-slate-950/60 border border-amber-200/70 dark:border-slate-800 px-1.5 py-1 text-center">
                  <span className="text-[9px] text-slate-500 block">MIT</span>
                  <span className="font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
                    {activePlayer.totalMit}
                  </span>
                </div>
                <div className="rounded-md bg-white/75 dark:bg-slate-950/60 border border-purple-200/70 dark:border-slate-800 px-1.5 py-1 text-center">
                  <span className="text-[9px] text-slate-500 block">Hold</span>
                  <span className="font-extrabold tabular-nums text-purple-600 dark:text-purple-400">
                    {activePlayer.totalHold}
                  </span>
                </div>
                <div className="rounded-md bg-white/75 dark:bg-slate-950/60 border border-rose-200/70 dark:border-slate-800 px-1.5 py-1 text-center">
                  <span className="text-[9px] text-slate-500 block">Trn</span>
                  <span className="font-extrabold tabular-nums text-slate-900 dark:text-white">
                    {activePlayer.tournamentsParticipated}
                  </span>
                </div>
              </div>
            </section>

            {/* Compact 2-Player Side-by-Side Comparison */}
            <section className="rounded-xl glass-panel border border-purple-200/70 dark:border-slate-800/70 p-2.5 sm:p-3 shadow-sm overflow-hidden min-w-0 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <GitCompare className="w-3.5 h-3.5 text-purple-600" />
                  {bn ? 'খেলোয়াড় তুলনা' : 'Head-to-Head Compare'}
                </h2>
                <CompactSelect
                  value={compareName}
                  onChange={setCompareName}
                  modalTitle={bn ? 'প্রতিপক্ষ বাছাই' : 'Select Opponent'}
                  placeholder={bn ? 'তুলনার খেলোয়াড়...' : 'Select opponent...'}
                  ariaLabel="Select opponent to compare"
                  className="h-7 px-2 text-[11px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-950 text-slate-900 dark:text-white max-w-full min-w-[150px]"
                  options={[
                    { value: '', label: bn ? 'তুলনার খেলোয়াড়...' : 'Select opponent...' },
                    ...careers
                      .filter((c) => c.playerName !== activePlayer.playerName)
                      .map((c) => ({
                        value: c.playerName,
                        label: c.playerName,
                        badge: `${c.totalWins}W`,
                      })),
                  ]}
                />
              </div>

              {comparePlayer && (
                <div className="w-full min-w-0 overflow-x-auto">
                  <table className="w-full text-[11px]">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase text-slate-500">
                        <th className="py-1 text-left">Metric</th>
                        <th className="py-1 text-right text-blue-700 dark:text-blue-400">{activePlayer.playerName}</th>
                        <th className="py-1 text-right text-purple-700 dark:text-purple-400">{comparePlayer.playerName}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800 tabular-nums">
                      <tr>
                        <td className="py-1 text-slate-600 dark:text-slate-300">M / W</td>
                        <td className="py-1 text-right font-bold">{activePlayer.totalMatches} / {activePlayer.totalWins}</td>
                        <td className="py-1 text-right font-bold">{comparePlayer.totalMatches} / {comparePlayer.totalWins}</td>
                      </tr>
                      <tr>
                        <td className="py-1 text-slate-600 dark:text-slate-300">Win %</td>
                        <td className="py-1 text-right font-bold">{activePlayer.winPercentage.toFixed(1)}%</td>
                        <td className="py-1 text-right font-bold">{comparePlayer.winPercentage.toFixed(1)}%</td>
                      </tr>
                      <tr>
                        <td className="py-1 text-slate-600 dark:text-slate-300">Avg Penalty</td>
                        <td className="py-1 text-right font-bold">{activePlayer.averageScore.toFixed(1)}</td>
                        <td className="py-1 text-right font-bold">{comparePlayer.averageScore.toFixed(1)}</td>
                      </tr>
                      <tr>
                        <td className="py-1 text-slate-600 dark:text-slate-300">Ranking Pts</td>
                        <td className="py-1 text-right font-extrabold text-blue-700 dark:text-blue-400">
                          {activePlayer.rankingPoints.toFixed(2)}
                        </td>
                        <td className="py-1 text-right font-extrabold text-purple-700 dark:text-purple-400">
                          {comparePlayer.rankingPoints.toFixed(2)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1 text-slate-600 dark:text-slate-300">MIT / Hold</td>
                        <td className="py-1 text-right">{activePlayer.totalMit} / {activePlayer.totalHold}</td>
                        <td className="py-1 text-right">{comparePlayer.totalMit} / {comparePlayer.totalHold}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Compact Match History Cards (2 columns on tablet/desktop) */}
            <section className="rounded-xl glass-panel border border-amber-200/70 dark:border-slate-800/70 p-2.5 sm:p-3 shadow-sm overflow-hidden min-w-0 space-y-2">
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-amber-500" />
                {bn ? 'ম্যাচ ইতিহাস' : 'Match History'} ({playerMatches.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[380px] overflow-y-auto pr-0.5">
                {playerMatches.map((m) => {
                  const slot = m.players.find(
                    (p) => p.playerName.trim().toLowerCase() === activePlayer.playerName.trim().toLowerCase()
                  );
                  const tileSummaries = computeMatchRemainingTilesSummary(m);
                  const playerTileSum = slot ? tileSummaries[slot.slotIndex] : undefined;
                  const isTilesExpanded = expandedMatchId === m.matchId;
                  const won =
                    m.finalResults?.winnerNames.includes(activePlayer.playerName) ||
                    (slot && m.finalResults?.winnerIds.includes(slot.playerId));
                  return (
                    <div
                      key={m.matchId}
                      className="rounded-lg border border-sky-200/70 dark:border-slate-800 bg-white/80 dark:bg-slate-950/75 px-2.5 py-2 space-y-1.5 min-w-0"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-bold text-[11px] text-slate-900 dark:text-white truncate">
                          {m.matchTitle}
                        </span>
                        {m.currentStatus === 'completed' && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold shrink-0 ${
                              won
                                ? 'bg-emerald-600 text-white'
                                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {won ? 'WIN' : 'LOSS'}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[10px] text-slate-600 dark:text-slate-400">
                        <span className="truncate tabular-nums">
                          {m.matchDate} · <strong>{slot?.totalPoints ?? 0}</strong>p ·{' '}
                          <strong>{playerTileSum?.totalTilesLeft ?? 0}</strong>{bn ? 'টি' : 'T'} · #{slot?.rank ?? '-'} ·{' '}
                          <strong className="text-blue-700 dark:text-blue-400">
                            {slot?.rankingPoints.toFixed(2) ?? '0.00'} RP
                          </strong>
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setExpandedMatchId(isTilesExpanded ? null : m.matchId)}
                            className={`h-6 px-2 rounded border text-[9.5px] font-bold inline-flex items-center gap-0.5 ${
                              isTilesExpanded
                                ? 'bg-amber-500 text-white border-amber-500'
                                : 'border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            <Layers className="w-2.5 h-2.5" />
                            {bn ? 'গুটি' : 'Tiles'}
                          </button>
                        </div>
                      </div>
                      {isTilesExpanded && playerTileSum && (
                        <div className="pt-1.5 mt-1 border-t border-slate-200/70 dark:border-slate-800 space-y-1">
                          {playerTileSum.roundDetails.length === 0 ? (
                            <p className="text-[9.5px] text-slate-500">{bn ? 'কোনো রাউন্ড নেই' : 'No rounds yet'}</p>
                          ) : (
                            playerTileSum.roundDetails.map((rd) => (
                              <div key={rd.roundNumber} className="flex items-start gap-1 text-[9.5px]">
                                <span className="font-bold text-slate-500 dark:text-slate-400 tabular-nums shrink-0 mt-0.5">
                                  R{rd.roundNumber}:
                                </span>
                                {rd.tiles.length > 0 ? (
                                  <div className="flex flex-wrap items-center gap-0.5 min-w-0">
                                    <span className="text-[9px] font-bold text-slate-600 dark:text-slate-300 mr-0.5 tabular-nums">
                                      ({rd.tiles.length}{bn ? 'টি' : 'T'})
                                    </span>
                                    {rd.tiles.map((tId, tIdx) => (
                                      <MiniDominoChip key={`${rd.roundNumber}-${tId}-${tIdx}`} tileId={tId} compact />
                                    ))}
                                  </div>
                                ) : rd.roundEvent === 'mit' ? (
                                  <span className="text-[9.5px] font-bold text-emerald-600 dark:text-emerald-400">
                                    MIT (0{bn ? 'টি' : 'T'})
                                  </span>
                                ) : rd.points > 0 ? (
                                  <span className="text-[9.5px] text-slate-500 tabular-nums">
                                    {rd.points}p ({bn ? 'ম্যানুয়াল' : 'manual'})
                                  </span>
                                ) : (
                                  <span className="text-[9px] text-slate-400">0{bn ? 'টি' : 'T'}</span>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
};
