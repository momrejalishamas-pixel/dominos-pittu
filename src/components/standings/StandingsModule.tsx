import React, { useMemo, useState } from 'react';
import { Award, Filter, RotateCcw, Search, Trophy, Users } from 'lucide-react';
import { computePlayerCareers, isTeamCategory } from '../../engine/scoringEngine';
import { formatCompactTournamentOption } from '../../engine/tournamentEngine';
import { Language, MatchCategory, MatchRecord, TournamentRecord } from '../../types/domino';
import { CompactSelect } from '../common/CompactSelect';

interface StandingsModuleProps {
  language: Language;
  matches: MatchRecord[];
  tournaments: TournamentRecord[];
  onInspectPlayer: (playerName: string) => void;
}

type CategoryFilter = 'all' | MatchCategory;
type FormatFilter = 'all' | '16' | '12' | '8' | '4';
type GroupFilter = 'all' | 'GA' | 'GB' | 'GC' | 'GD';

export const StandingsModule: React.FC<StandingsModuleProps> = ({
  language,
  matches,
  tournaments,
  onInspectPlayer,
}) => {
  const bn = language === 'bn';
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [formatFilter, setFormatFilter] = useState<FormatFilter>('all');
  const [groupFilter, setGroupFilter] = useState<GroupFilter>('all');
  const [tournamentFilter, setTournamentFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'players' | 'teams'>('players');

  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      if (m.currentStatus !== 'completed' || !m.finalResults) return false;
      if (categoryFilter !== 'all' && m.matchType !== categoryFilter) return false;
      if (tournamentFilter !== 'all' && m.tournamentId !== tournamentFilter) return false;
      if (dateFrom && m.matchDate < dateFrom) return false;
      if (dateTo && m.matchDate > dateTo) return false;
      if (formatFilter !== 'all') {
        const str = `${m.tournamentType || ''} ${m.stageLabel || ''} ${m.scheduleLabel || ''}`.toLowerCase();
        if (formatFilter === '16' && !str.includes('16')) return false;
        if (formatFilter === '12' && !str.includes('12')) return false;
        if (formatFilter === '8' && !str.includes('8') && !str.includes('quarter')) return false;
        if (formatFilter === '4' && !m.isGrandFinale && !str.includes('semi') && !str.includes('final')) return false;
      }
      if (groupFilter !== 'all') {
        const hasGroup = m.players.some((p) => p.groupName === groupFilter);
        if (!hasGroup) return false;
      }
      return true;
    });
  }, [matches, categoryFilter, tournamentFilter, dateFrom, dateTo, formatFilter, groupFilter]);

  const playerStandings = useMemo(() => {
    const careers = computePlayerCareers(filteredMatches);
    const q = searchQuery.trim().toLowerCase();
    return careers.filter((c) => (!q ? true : c.playerName.toLowerCase().includes(q)));
  }, [filteredMatches, searchQuery]);

  const teamStandings = useMemo(() => {
    const map = new Map<
      string,
      {
        teamName: string;
        matches: number;
        wins: number;
        losses: number;
        totalPenalty: number;
        rankingPoints: number;
      }
    >();

    for (const m of filteredMatches) {
      if (!isTeamCategory(m.matchType) || !m.finalResults) continue;
      const teamAName = m.players[0].teamName || m.players[2].teamName || 'Team A';
      const teamBName = m.players[1].teamName || m.players[3].teamName || 'Team B';
      const teamAPts = m.players[0].totalPoints + m.players[2].totalPoints;
      const teamBPts = m.players[1].totalPoints + m.players[3].totalPoints;
      const teamARp = Number((m.players[0].rankingPoints + m.players[2].rankingPoints).toFixed(2));
      const teamBRp = Number((m.players[1].rankingPoints + m.players[3].rankingPoints).toFixed(2));

      const applyTeam = (name: string, won: boolean, pts: number, rp: number) => {
        const key = name.trim().toLowerCase();
        const cur = map.get(key) || {
          teamName: name,
          matches: 0,
          wins: 0,
          losses: 0,
          totalPenalty: 0,
          rankingPoints: 0,
        };
        cur.matches += 1;
        if (won) cur.wins += 1;
        else cur.losses += 1;
        cur.totalPenalty += pts;
        cur.rankingPoints = Number((cur.rankingPoints + rp).toFixed(2));
        map.set(key, cur);
      };

      applyTeam(teamAName, m.finalResults.winningTeam === 'Team A', teamAPts, teamARp);
      applyTeam(teamBName, m.finalResults.winningTeam === 'Team B', teamBPts, teamBRp);
    }

    const q = searchQuery.trim().toLowerCase();
    return Array.from(map.values())
      .filter((t) => (!q ? true : t.teamName.toLowerCase().includes(q)))
      .sort((a, b) => b.wins - a.wins || b.rankingPoints - a.rankingPoints || a.totalPenalty - b.totalPenalty);
  }, [filteredMatches, searchQuery]);

  const resetFilters = () => {
    setCategoryFilter('all');
    setFormatFilter('all');
    setGroupFilter('all');
    setTournamentFilter('all');
    setDateFrom('');
    setDateTo('');
    setSearchQuery('');
  };

  const matchCategoryLabel = (cat: MatchCategory) => {
    switch (cat) {
      case 'individual':
        return '1v1v1v1';
      case 'rotational_league':
        return 'Mix League';
      case 'individual_knockout':
        return 'Ind. KO';
      case 'team_friendly':
        return '2×2 Friendly';
      case 'team_knockout':
        return '2×2 KO';
    }
  };

  return (
    <div className="space-y-2 sm:space-y-3 w-full min-w-0">
      {/* Compact Header & Filter Strip */}
      <section className="rounded-xl glass-panel border border-sky-200/70 dark:border-slate-800/70 p-2 sm:p-3 shadow-sm min-w-0 overflow-hidden space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg glass-pastel-amber border border-amber-200/80 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Trophy className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-tight truncate">
                {bn ? 'অফিসিয়াল লিডারবোর্ড' : 'Official Standings Leaderboard'}
              </h1>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {bn
                  ? `০–১২০+ RP চার্ট · ${filteredMatches.length} সম্পন্ন ম্যাচ`
                  : `0–120+ RP Chart · ${filteredMatches.length} completed matches`}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-0.5 bg-slate-100/90 dark:bg-slate-950/85 p-0.5 rounded-lg border border-sky-200/70 dark:border-slate-800 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('players')}
              className={`h-6 px-2 rounded-md text-[10px] font-bold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                viewMode === 'players'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              <Award className="w-3 h-3" />
              <span>{bn ? 'খেলোয়াড়' : 'Players'}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('teams')}
              className={`h-6 px-2 rounded-md text-[10px] font-bold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                viewMode === 'teams'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              <Users className="w-3 h-3" />
              <span>{bn ? '২×২ টিম' : '2×2 Teams'}</span>
            </button>
          </div>
        </div>

        {/* Compact Filters */}
        <div className="pt-1.5 border-t border-slate-200/60 dark:border-slate-800/70 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
          <div className="relative col-span-2 sm:col-span-1 lg:col-span-2 min-w-0">
            <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={bn ? 'খেলোয়াড় / টিম...' : 'Search player or team...'}
              className="w-full h-7 pl-6 pr-2 text-[11px] rounded-md border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <CompactSelect
            value={categoryFilter}
            onChange={(val) => setCategoryFilter(val as CategoryFilter)}
            modalTitle={bn ? 'ক্যাটাগরি বাছাই' : 'Select Category'}
            ariaLabel="Category filter"
            className="h-7 px-2 text-[10.5px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-950 text-slate-900 dark:text-white min-w-0"
            options={[
              { value: 'all', label: bn ? 'সব ক্যাটাগরি' : 'All Categories' },
              { value: 'individual', label: '1v1v1v1 Individual', badge: '1v1' },
              { value: 'rotational_league', label: 'Mix League', badge: 'MIX' },
              { value: 'individual_knockout', label: 'Ind. Knockout', badge: 'KO' },
              { value: 'team_friendly', label: '2×2 Team', badge: '2×2' },
              { value: 'team_knockout', label: '2×2 Knockout', badge: 'TKO' },
            ]}
          />

          <CompactSelect
            value={formatFilter}
            onChange={(val) => setFormatFilter(val as FormatFilter)}
            modalTitle={bn ? 'ফরম্যাট সাইজ' : 'Select Format Size'}
            ariaLabel="Format filter"
            className="h-7 px-2 text-[10.5px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-950 text-slate-900 dark:text-white min-w-0"
            options={[
              { value: 'all', label: bn ? 'সব সাইজ' : 'All Sizes' },
              { value: '16', label: '16P / 16T', badge: '16' },
              { value: '12', label: '12P / 12T', badge: '12' },
              { value: '8', label: '8P / 8T', badge: '8' },
              { value: '4', label: '4P / Final', badge: '4' },
            ]}
          />

          <CompactSelect
            value={tournamentFilter}
            onChange={setTournamentFilter}
            modalTitle={bn ? 'টুর্নামেন্ট বাছাই' : 'Select Tournament'}
            ariaLabel="Tournament filter"
            className="h-7 px-2 text-[10.5px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-950 text-slate-900 dark:text-white min-w-0"
            options={[
              {
                value: 'all',
                label: bn ? 'সব টুর্নামেন্ট' : 'All Tournaments',
                badge: 'ALL',
              },
              ...tournaments.map((trn) => {
                const fmt = formatCompactTournamentOption(trn);
                return {
                  value: trn.tournamentId,
                  label: fmt.label,
                  subtitle: fmt.subtitle,
                  badge: fmt.badge,
                };
              }),
            ]}
          />

          <div className="flex items-center gap-1 min-w-0">
            <CompactSelect
              value={groupFilter}
              onChange={(val) => setGroupFilter(val as GroupFilter)}
              modalTitle={bn ? 'গ্রুপ বাছাই' : 'Select Group'}
              ariaLabel="Group filter"
              className="flex-1 min-w-0 h-7 px-2 text-[10.5px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-950 text-slate-900 dark:text-white"
              options={[
                { value: 'all', label: bn ? 'সব গ্রুপ' : 'All Grp' },
                { value: 'GA', label: 'Group A', badge: 'GA' },
                { value: 'GB', label: 'Group B', badge: 'GB' },
                { value: 'GC', label: 'Group C', badge: 'GC' },
                { value: 'GD', label: 'Group D', badge: 'GD' },
              ]}
            />
            <button
              type="button"
              onClick={resetFilters}
              title={bn ? 'রিসেট' : 'Reset Filters'}
              className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
          <Filter className="w-3 h-3 shrink-0" />
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="min-w-0 flex-1 sm:flex-initial h-6 px-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-950 text-slate-800 dark:text-slate-200 text-[10px]"
          />
          <span className="shrink-0">→</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="min-w-0 flex-1 sm:flex-initial h-6 px-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-950 text-slate-800 dark:text-slate-200 text-[10px]"
          />
        </div>
      </section>

      {/* Compact Standings Table */}
      <section className="rounded-xl glass-panel border border-emerald-200/70 dark:border-slate-800/70 shadow-sm overflow-hidden min-w-0">
        {viewMode === 'players' ? (
          <div className="w-full min-w-0 overflow-x-auto">
            <table className="w-full text-[11px] text-left">
              <thead className="bg-gradient-to-r from-sky-100/85 via-emerald-50/85 to-purple-100/85 dark:from-slate-800/90 dark:via-slate-800/90 dark:to-slate-800/90 text-[10px] uppercase tracking-wide text-slate-700 dark:text-slate-300">
                <tr>
                  <th className="py-1.5 px-2 font-bold whitespace-nowrap">#</th>
                  <th className="py-1.5 px-2 font-bold whitespace-nowrap">{bn ? 'খেলোয়াড়' : 'Player'}</th>
                  <th className="py-1.5 px-2 text-right font-bold whitespace-nowrap">M</th>
                  <th className="py-1.5 px-2 text-right font-bold whitespace-nowrap">W</th>
                  <th className="py-1.5 px-2 text-right font-bold whitespace-nowrap">L</th>
                  <th className="py-1.5 px-2 text-right font-bold whitespace-nowrap">Win%</th>
                  <th className="py-1.5 px-2 text-right font-bold whitespace-nowrap">Avg</th>
                  <th className="py-1.5 px-2 text-right font-bold whitespace-nowrap">Best</th>
                  <th className="py-1.5 px-2 text-right font-bold whitespace-nowrap">MIT/H</th>
                  <th className="py-1.5 px-2 text-right font-bold text-blue-700 dark:text-blue-400 whitespace-nowrap">
                    RP
                  </th>
                  <th className="py-1.5 px-2 text-center font-bold whitespace-nowrap">Form</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                {playerStandings.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                      {bn
                        ? 'ফিল্টার অনুযায়ী কোনো সম্পন্ন ম্যাচ পাওয়া যায়নি।'
                        : 'No completed match standings match your filters.'}
                    </td>
                  </tr>
                ) : (
                  playerStandings.map((p, index) => (
                    <tr
                      key={p.playerId + p.playerName}
                      className="hover:bg-white/60 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-1.5 px-2 font-mono font-bold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                        {index + 1}
                      </td>
                      <td className="py-1.5 px-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onInspectPlayer(p.playerName)}
                          className="font-bold text-blue-700 dark:text-blue-400 hover:underline text-left whitespace-nowrap"
                        >
                          {p.playerName}
                        </button>
                      </td>
                      <td className="py-1.5 px-2 text-right tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {p.totalMatches}
                      </td>
                      <td className="py-1.5 px-2 text-right tabular-nums font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        {p.totalWins}
                      </td>
                      <td className="py-1.5 px-2 text-right tabular-nums text-rose-600 dark:text-rose-400 whitespace-nowrap">
                        {p.totalLosses}
                      </td>
                      <td className="py-1.5 px-2 text-right tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {p.winPercentage.toFixed(0)}%
                      </td>
                      <td className="py-1.5 px-2 text-right tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {p.averageScore.toFixed(1)}
                      </td>
                      <td className="py-1.5 px-2 text-right tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {p.bestScore ?? '—'}
                      </td>
                      <td className="py-1.5 px-2 text-right tabular-nums text-[10px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {p.totalMit}/{p.totalHold}
                      </td>
                      <td
                        className={`py-1.5 px-2 text-right tabular-nums font-extrabold whitespace-nowrap ${
                          p.rankingPoints < 0
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-blue-700 dark:text-blue-300'
                        }`}
                      >
                        {p.rankingPoints.toFixed(2)}
                      </td>
                      <td className="py-1.5 px-2 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          {p.last5Form.map((res, idx) => (
                            <span
                              key={idx}
                              className={`w-4 h-4 rounded text-[9px] font-bold inline-flex items-center justify-center ${
                                res === 'W'
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                              }`}
                            >
                              {res}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="w-full min-w-0 overflow-x-auto">
            <table className="w-full text-[11px] text-left">
              <thead className="bg-gradient-to-r from-sky-100/85 via-emerald-50/85 to-purple-100/85 dark:from-slate-800/90 dark:via-slate-800/90 dark:to-slate-800/90 text-[10px] uppercase tracking-wide text-slate-700 dark:text-slate-300">
                <tr>
                  <th className="py-1.5 px-2 font-bold">#</th>
                  <th className="py-1.5 px-2 font-bold whitespace-nowrap">{bn ? 'টিমের নাম' : 'Team Name'}</th>
                  <th className="py-1.5 px-2 text-right font-bold">M</th>
                  <th className="py-1.5 px-2 text-right font-bold">W</th>
                  <th className="py-1.5 px-2 text-right font-bold">L</th>
                  <th className="py-1.5 px-2 text-right font-bold whitespace-nowrap">Pen Pts</th>
                  <th className="py-1.5 px-2 text-right font-bold text-blue-700 dark:text-blue-400 whitespace-nowrap">
                    Team RP
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                {teamStandings.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                      {bn ? 'কোনো সম্পন্ন ২×২ টিম ম্যাচ নেই।' : 'No completed 2×2 Team matches match your filters.'}
                    </td>
                  </tr>
                ) : (
                  teamStandings.map((tm, index) => (
                    <tr key={tm.teamName} className="hover:bg-white/60 dark:hover:bg-slate-800/50">
                      <td className="py-1.5 px-2 font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                        {index + 1}
                      </td>
                      <td className="py-1.5 px-2 font-bold text-slate-900 dark:text-white whitespace-nowrap">{tm.teamName}</td>
                      <td className="py-1.5 px-2 text-right tabular-nums">{tm.matches}</td>
                      <td className="py-1.5 px-2 text-right tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                        {tm.wins}
                      </td>
                      <td className="py-1.5 px-2 text-right tabular-nums text-rose-600 dark:text-rose-400">
                        {tm.losses}
                      </td>
                      <td className="py-1.5 px-2 text-right tabular-nums">{tm.totalPenalty}</td>
                      <td className="py-1.5 px-2 text-right tabular-nums font-extrabold text-blue-700 dark:text-blue-300">
                        {tm.rankingPoints.toFixed(2)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Compact Contributing Completed Matches */}
      {filteredMatches.length > 0 && (
        <section className="rounded-xl glass-panel border border-purple-200/70 dark:border-slate-800/70 p-2 sm:p-3 shadow-sm min-w-0 overflow-hidden space-y-1.5">
          <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
            {bn ? 'সাম্প্রতিক ফলাফল ভিত্তিক ম্যাচ' : 'Contributing Completed Matches'} ({filteredMatches.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
            {filteredMatches.slice(0, 6).map((m, idx) => {
              const cardTints = [
                'glass-pastel-sky border-sky-200/80 dark:border-slate-800',
                'glass-pastel-emerald border-emerald-200/80 dark:border-slate-800',
                'glass-pastel-amber border-amber-200/80 dark:border-slate-800',
                'glass-pastel-purple border-purple-200/80 dark:border-slate-800',
              ];
              return (
                <div
                  key={m.matchId}
                  className={`rounded-lg border px-2.5 py-1.5 text-[10.5px] space-y-0.5 min-w-0 ${cardTints[idx % 4]}`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-bold text-slate-900 dark:text-white truncate">{m.matchTitle}</span>
                    <span className="px-1.5 py-0.5 rounded bg-blue-600/10 text-blue-700 dark:text-blue-300 text-[9.5px] font-bold whitespace-nowrap shrink-0">
                      {matchCategoryLabel(m.matchType)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="text-slate-500 dark:text-slate-400 shrink-0">
                      {m.matchDate} · R{m.rounds.length}
                    </span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400 truncate">
                      ★ {m.finalResults?.winningTeamName || m.finalResults?.winnerNames.join(' & ')}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
