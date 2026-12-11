import React, { useMemo, useState } from 'react';
import {
  Archive,
  Award,
  CheckCircle2,
  Download,
  Eye,
  Layers,
  Play,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  computeMatchRemainingTilesSummary,
  formatLocalTimestamp,
  generateMatchCsv,
  getLocalIsoDateString,
  isTeamCategory,
  isUnplayedBlankMatch,
} from '../../engine/scoringEngine';
import {
  AuditLogEntry,
  Language,
  MatchCategory,
  MatchRecord,
  TournamentRecord,
  UserSettings,
  WorkspaceBackup,
} from '../../types/domino';
import { CompactSelect } from '../common/CompactSelect';
import { ConfirmModal } from '../common/ConfirmModal';
import { MiniDominoChip } from '../common/MiniDominoChip';

interface ResultsAndArchiveModuleProps {
  language: Language;
  mode: 'results' | 'history';
  isAdmin: boolean;
  matches: MatchRecord[];
  tournaments: TournamentRecord[];
  auditLogs: AuditLogEntry[];
  settings: UserSettings;
  onOpenMatchInScoreboard: (matchId: string) => void;
  onDeleteMatch: (matchId: string) => void;
  onDeleteTournament: (tournamentId: string) => void;
}

export const ResultsAndArchiveModule: React.FC<ResultsAndArchiveModuleProps> = ({
  language,
  mode,
  isAdmin,
  matches,
  tournaments,
  auditLogs,
  settings,
  onOpenMatchInScoreboard,
  onDeleteMatch,
  onDeleteTournament,
}) => {
  const bn = language === 'bn';
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'live' | 'completed'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | MatchCategory>('all');
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);
  const [pendingDeleteMatch, setPendingDeleteMatch] = useState<MatchRecord | null>(null);
  const [pendingDeleteTournament, setPendingDeleteTournament] = useState<TournamentRecord | null>(null);

  const completedMatches = useMemo(
    () =>
      matches
        .filter((m) => m.currentStatus === 'completed' && m.finalResults)
        .sort((a, b) => (b.endTime || b.updatedAtIso).localeCompare(a.endTime || a.updatedAtIso)),
    [matches]
  );

  const archiveMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return matches
      .filter((m) => {
        if (isUnplayedBlankMatch(m)) return false;
        if (statusFilter !== 'all' && m.currentStatus !== statusFilter) return false;
        if (categoryFilter !== 'all' && m.matchType !== categoryFilter) return false;
        if (q) {
          const text = `${m.matchTitle} ${m.scheduleLabel} ${m.players.map((p) => p.playerName).join(' ')}`.toLowerCase();
          if (!text.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso));
  }, [matches, statusFilter, categoryFilter, searchQuery]);

  const handleDownloadMatchCsv = (match: MatchRecord) => {
    const csv = generateMatchCsv(match);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${match.matchId}_scorecard.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleBackupJson = () => {
    const backup: WorkspaceBackup = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      matches,
      tournaments,
      auditLogs,
      settings,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dominos_pittu_backup_${getLocalIsoDateString()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderRemainingTilesPanel = (match: MatchRecord) => {
    const summaries = computeMatchRemainingTilesSummary(match);
    const totalMatchTiles = summaries.reduce((acc, s) => acc + s.totalTilesLeft, 0);

    return (
      <div className="rounded-lg border border-sky-200/80 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/90 p-2 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1">
            <Layers className="w-3 h-3 text-blue-600 dark:text-blue-400" />
            {bn ? 'হাতে থাকা গুটির হিসাব' : 'Remaining Hand Tiles Breakdown'}
          </span>
          <span className="text-[9.5px] font-bold text-blue-700 dark:text-blue-400 tabular-nums">
            {bn ? `মোট ${totalMatchTiles}টি গুটি` : `${totalMatchTiles} tiles total`}
          </span>
        </div>

        {match.rounds.length === 0 ? (
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            {bn ? 'এখনো কোনো রাউন্ড খেলা হয়নি।' : 'No rounds played yet.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5">
            {summaries.map((s) => (
              <div
                key={s.slotIndex}
                className="rounded-md bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-1.5 space-y-1 min-w-0"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-bold text-[10.5px] text-slate-900 dark:text-white truncate">
                    {s.playerName}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-blue-600/10 text-blue-700 dark:text-blue-300 text-[9px] font-extrabold tabular-nums shrink-0">
                    {bn ? `${s.totalTilesLeft}টি গুটি` : `${s.totalTilesLeft} tiles`}
                  </span>
                </div>

                {s.roundDetails.length > 0 && (
                  <div className="space-y-1 pt-0.5 border-t border-slate-100 dark:border-slate-800">
                    {s.roundDetails.map((rd) => (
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
                          <span className="text-[9.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {rd.points}p ({bn ? 'ম্যানুয়াল' : 'manual'})
                          </span>
                        ) : (
                          <span className="text-[9.5px] text-slate-400">
                            0{bn ? 'টি' : 'T'}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  if (mode === 'results') {
    const completedTournaments = tournaments.filter((t) => t.status === 'completed' || t.champion);
    return (
      <div className="space-y-2.5 sm:space-y-3 w-full min-w-0">
        <section className="rounded-xl glass-panel border border-emerald-200/70 dark:border-slate-800/70 p-2 sm:p-3 shadow-sm min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg glass-pastel-emerald border border-emerald-200 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Award className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-tight truncate">
                  {bn ? 'ম্যাচ ও টুর্নামেন্টের চূড়ান্ত ফলাফল' : 'Completed Match & Tournament Results'}
                </h1>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {bn
                    ? `সম্পন্ন ম্যাচ: ${completedMatches.length} · চ্যাম্পিয়ন: ${completedTournaments.length}`
                    : `${completedMatches.length} completed matches · Official rankings & winners`}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Completed Tournaments */}
        {completedTournaments.length > 0 && (
          <section className="space-y-1.5">
            <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              {bn ? 'টুর্নামেন্ট চ্যাম্পিয়নস' : 'Tournament Champions'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {completedTournaments.map((trn) => (
                <div
                  key={trn.tournamentId}
                  className="rounded-xl glass-pastel-amber border border-amber-300/80 dark:border-amber-800/80 p-2.5 shadow-sm space-y-1.5 min-w-0 overflow-hidden"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                      {trn.tournamentName}
                    </h3>
                    <span className="text-[9.5px] font-bold uppercase text-amber-700 dark:text-amber-400 shrink-0">
                      {trn.tournamentType.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <div className="rounded-lg bg-white/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-2 py-1.5">
                      <span className="text-[9.5px] text-amber-700 dark:text-amber-300 block font-bold">Champion</span>
                      <span className="font-extrabold text-slate-900 dark:text-white truncate block">
                        {trn.champion || 'Confirmed'}
                      </span>
                    </div>
                    <div className="rounded-lg bg-white/80 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-2 py-1.5">
                      <span className="text-[9.5px] text-slate-500 dark:text-slate-400 block font-bold">Runner-Up</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200 truncate block">
                        {trn.runnerUp || 'Confirmed'}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Completed Matches */}
        {completedMatches.length === 0 ? (
          <div className="rounded-xl glass-panel border border-slate-200/70 dark:border-slate-800/70 p-6 text-center text-xs text-slate-600 dark:text-slate-400">
            {bn ? 'এখনো কোনো ম্যাচ সম্পন্ন হয়নি।' : 'No completed matches recorded yet.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {completedMatches.map((m) => {
              const res = m.finalResults!;
              const isExpanded = expandedMatchId === m.matchId;
              const tileSummaries = computeMatchRemainingTilesSummary(m);
              return (
                <div
                  key={m.matchId}
                  className="rounded-xl glass-panel border border-sky-200/70 dark:border-slate-800/70 p-2.5 shadow-sm space-y-2 min-w-0 overflow-hidden"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 truncate">
                          {m.scheduleLabel}
                        </span>
                        <span className="text-[9.5px] text-slate-400 shrink-0">· {m.matchDate}</span>
                      </div>
                      <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                        {m.matchTitle}
                      </h3>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {m.rounds.length} Rounds
                        {res.tieBreakerRoundsPlayed > 0 ? ` (${res.tieBreakerRoundsPlayed} TB)` : ''}
                      </p>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 text-[9.5px] font-extrabold shrink-0">
                      DONE
                    </span>
                  </div>

                  {res.winningTeamName && (
                    <div className="rounded-lg bg-emerald-50/90 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-2 py-1 text-[10.5px] flex flex-wrap items-center justify-between gap-1">
                      <span className="font-bold text-emerald-800 dark:text-emerald-300 truncate">
                        ★ {res.winningTeamName} ({res.winnerNames.join(' & ')})
                      </span>
                      <span className="text-[10px] text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                        A: {res.teamATotal} · B: {res.teamBTotal}
                      </span>
                    </div>
                  )}

                  {/* 2x2 Compact Player Rankings Grid */}
                  <div className="grid grid-cols-2 gap-1">
                    {res.rankings.map((r) => {
                      const tSum = tileSummaries[r.slotIndex];
                      return (
                        <div
                          key={r.slotIndex}
                          className="flex items-center justify-between gap-1 px-2 py-1 rounded-md bg-white/80 dark:bg-slate-950/80 border border-slate-200/80 dark:border-slate-800 text-[10px] min-w-0"
                        >
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="font-black tabular-nums text-slate-900 dark:text-white shrink-0">
                              #{r.rank}
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white truncate">{r.playerName}</span>
                            {r.mitCount > 0 && (
                              <span className="px-1 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[8.5px] font-bold shrink-0">
                                M{r.mitCount}
                              </span>
                            )}
                          </div>
                          <span className="tabular-nums font-bold text-blue-700 dark:text-blue-400 shrink-0">
                            {r.totalPoints}p · {tSum.totalTilesLeft}{bn ? 'টি' : 'T'}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-3 gap-1 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setExpandedMatchId(isExpanded ? null : m.matchId)}
                      className="h-6.5 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900 text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1"
                    >
                      <Eye className="w-3 h-3" />
                      {isExpanded ? (bn ? 'বন্ধ' : 'Hide') : bn ? 'রাউন্ড' : 'Rounds'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenMatchInScoreboard(m.matchId)}
                      className="h-6.5 px-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold inline-flex items-center justify-center gap-1"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {bn ? 'স্কোরকার্ড' : 'Scorecard'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadMatchCsv(m)}
                      className="h-6.5 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900 text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1"
                    >
                      <Download className="w-3 h-3" />
                      CSV
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="mt-1 space-y-2 min-w-0">
                      {renderRemainingTilesPanel(m)}
                      <div className="w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-slate-950/85">
                        <table className="w-full text-[10.5px] text-left">
                          <thead className="bg-slate-100 dark:bg-slate-800">
                            <tr>
                              <th className="py-1 px-2">R#</th>
                              {m.players.map((p) => (
                                <th key={p.slotIndex} className="py-1 px-2 text-right whitespace-nowrap">
                                  {p.playerName}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-slate-800 tabular-nums">
                            {m.rounds.map((r) => (
                              <tr key={r.roundNumber}>
                                <td className="py-1 px-2 font-bold whitespace-nowrap">
                                  R{r.roundNumber}
                                  {r.roundEvent !== 'normal' ? ` (${r.roundEvent.toUpperCase()})` : ''}
                                </td>
                                {r.cells.map((c, idx) => (
                                  <td key={idx} className="py-1 px-2 text-right align-top">
                                    <div className="font-bold">{c.points}p</div>
                                    {c.selectedTiles && c.selectedTiles.length > 0 && (
                                      <div className="text-[9px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                        {c.selectedTiles.length}{bn ? 'টি' : 'T'}
                                      </div>
                                    )}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // HISTORY ARCHIVE MODE
  return (
    <div className="space-y-2.5 sm:space-y-3 w-full min-w-0">
      <section className="rounded-xl glass-panel border border-sky-200/70 dark:border-slate-800/70 p-2 sm:p-3 shadow-sm min-w-0 overflow-hidden space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg glass-pastel-sky border border-sky-200 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Archive className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-tight truncate">
                {bn ? 'হিস্ট্রি আর্কাইভ ও ব্যাকআপ' : 'History Archive & Audit Trail'}
              </h1>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {archiveMatches.length} {bn ? 'টি ম্যাচ' : 'matches'} · {auditLogs.length} {bn ? 'টি অডিট লগ' : 'audit logs'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleBackupJson}
            className="h-7 px-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-[10.5px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Download className="w-3 h-3" />
            {bn ? 'ব্যাকআপ' : 'Backup JSON'}
          </button>
        </div>

        <div className="pt-1.5 border-t border-slate-200/60 dark:border-slate-800/70 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          <div className="relative col-span-2 min-w-0">
            <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={bn ? 'ম্যাচ বা খেলোয়াড়...' : 'Search match or player...'}
              className="w-full h-7 pl-6 pr-2 text-[11px] rounded-md border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <CompactSelect
            value={statusFilter}
            onChange={(val) => setStatusFilter(val as 'all' | 'live' | 'completed')}
            modalTitle={bn ? 'ম্যাচের অবস্থা' : 'Match Status'}
            ariaLabel="Status filter"
            className="h-7 px-2 text-[10.5px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-950 text-slate-900 dark:text-white min-w-0"
            options={[
              { value: 'all', label: bn ? 'সব অবস্থা' : 'All Status' },
              { value: 'live', label: bn ? 'চলমান (Live)' : 'Live', badge: 'LIVE' },
              { value: 'completed', label: bn ? 'সম্পন্ন (Done)' : 'Completed', badge: 'DONE' },
            ]}
          />
          <div className="flex items-center gap-1 min-w-0">
            <CompactSelect
              value={categoryFilter}
              onChange={(val) => setCategoryFilter(val as 'all' | MatchCategory)}
              modalTitle={bn ? 'ক্যাটাগরি বাছাই' : 'Select Category'}
              ariaLabel="Category filter"
              className="flex-1 min-w-0 h-7 px-2 text-[10.5px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-950 text-slate-900 dark:text-white"
              options={[
                { value: 'all', label: bn ? 'সব ক্যাটাগরি' : 'All Categories' },
                { value: 'individual', label: '1v1v1v1 Individual', badge: '1v1' },
                { value: 'rotational_league', label: 'Mix League', badge: 'MIX' },
                { value: 'individual_knockout', label: 'Ind. Knockout', badge: 'KO' },
                { value: 'team_friendly', label: '2×2 Team', badge: '2×2' },
                { value: 'team_knockout', label: '2×2 Knockout', badge: 'TKO' },
              ]}
            />
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
                setCategoryFilter('all');
              }}
              className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0"
              title="Reset"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        </div>
      </section>

      {/* Matches List: Mobile Card View + Desktop Table */}
      <section className="rounded-xl glass-panel border border-emerald-200/70 dark:border-slate-800/70 overflow-hidden shadow-sm min-w-0">
        {/* Mobile Slim List */}
        <div className="sm:hidden divide-y divide-slate-200/70 dark:divide-slate-800">
          {archiveMatches.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              {bn ? 'আর্কাইভে কোনো ম্যাচ নেই।' : 'No matches found in archive.'}
            </div>
          ) : (
            archiveMatches.map((m) => {
              const canDelete = m.currentStatus !== 'completed' || isAdmin;
              const tileSummaries = computeMatchRemainingTilesSummary(m);
              const totalMatchTiles = tileSummaries.reduce((acc, s) => acc + s.totalTilesLeft, 0);
              const isTilesExpanded = expandedMatchId === m.matchId;
              return (
                <div key={m.matchId} className="p-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-bold text-[11.5px] text-slate-900 dark:text-white truncate">
                      {m.matchTitle}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold shrink-0 ${
                        m.currentStatus === 'completed'
                          ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-400'
                          : 'bg-blue-600/15 text-blue-700 dark:text-blue-300'
                      }`}
                    >
                      {m.currentStatus === 'completed' ? 'DONE' : 'LIVE'}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {m.matchDate} · {m.rounds.length}R · {totalMatchTiles} {bn ? 'টি গুটি' : 'tiles'} · {m.scheduleLabel}
                  </div>
                  <div className="grid grid-cols-2 gap-1 text-[10px]">
                    {m.players.map((p, pIdx) => {
                      const tSum = tileSummaries[pIdx];
                      return (
                        <div
                          key={p.slotIndex}
                          className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded bg-white/70 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800 min-w-0"
                        >
                          <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                            {p.playerName}
                          </span>
                          <span className="tabular-nums text-[9.5px] font-bold text-blue-700 dark:text-blue-400 shrink-0">
                            {p.totalPoints}p · {tSum.totalTilesLeft}{bn ? 'টি' : 'T'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setExpandedMatchId(isTilesExpanded ? null : m.matchId)}
                      className={`h-6 px-2 rounded border text-[10px] font-bold inline-flex items-center gap-1 transition-colors ${
                        isTilesExpanded
                          ? 'bg-amber-500 text-white border-amber-500'
                          : 'border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      <Layers className="w-3 h-3" />
                      {isTilesExpanded
                        ? bn
                          ? 'বন্ধ'
                          : 'Hide Tiles'
                        : bn
                        ? `গুটি (${totalMatchTiles})`
                        : `Tiles (${totalMatchTiles})`}
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenMatchInScoreboard(m.matchId)}
                        className="h-6 px-2 rounded bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold inline-flex items-center gap-0.5"
                      >
                        <Play className="w-2.5 h-2.5 fill-current" />
                        {m.currentStatus === 'completed' ? (bn ? 'দেখুন' : 'View') : bn ? 'খেলুন' : 'Resume'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadMatchCsv(m)}
                        className="w-6 h-6 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center"
                        title="Export CSV"
                      >
                        <Download className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={!canDelete}
                        onClick={() => setPendingDeleteMatch(m)}
                        className="w-6 h-6 rounded border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 flex items-center justify-center disabled:opacity-35"
                        title={canDelete ? 'Delete Match' : 'Only Admin can delete completed matches'}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  {isTilesExpanded && renderRemainingTilesPanel(m)}
                </div>
              );
            })
          )}
        </div>

        {/* Tablet / Desktop Compact Table */}
        <div className="hidden sm:block w-full min-w-0 overflow-x-auto">
          <table className="w-full text-[11px] text-left">
            <thead className="bg-gradient-to-r from-sky-100/85 via-emerald-50/85 to-purple-100/85 dark:from-slate-800 dark:via-slate-800 dark:to-slate-800 text-[10px] uppercase text-slate-700 dark:text-slate-300">
              <tr>
                <th className="py-1.5 px-2.5">{bn ? 'ম্যাচ' : 'Match'}</th>
                <th className="py-1.5 px-2 whitespace-nowrap">{bn ? 'তারিখ' : 'Date'}</th>
                <th className="py-1.5 px-2">{bn ? 'খেলোয়াড়' : 'Players'}</th>
                <th className="py-1.5 px-2 text-center">R</th>
                <th className="py-1.5 px-2">{bn ? 'অবস্থা' : 'Status'}</th>
                <th className="py-1.5 px-2.5 text-right">{bn ? 'কার্যক্রম' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {archiveMatches.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    {bn ? 'আর্কাইভে কোনো ম্যাচ পাওয়া যায়নি।' : 'No matches found in archive.'}
                  </td>
                </tr>
              ) : (
                archiveMatches.map((m) => {
                  const canDelete = m.currentStatus !== 'completed' || isAdmin;
                  const tileSummaries = computeMatchRemainingTilesSummary(m);
                  const totalMatchTiles = tileSummaries.reduce((acc, s) => acc + s.totalTilesLeft, 0);
                  const isTilesExpanded = expandedMatchId === m.matchId;
                  return (
                    <React.Fragment key={m.matchId}>
                      <tr className="hover:bg-white/60 dark:hover:bg-slate-800/40">
                        <td className="py-1.5 px-2.5 min-w-[180px] max-w-[260px]">
                          <p className="font-bold text-slate-900 dark:text-white truncate">{m.matchTitle}</p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{m.scheduleLabel}</p>
                        </td>
                        <td className="py-1.5 px-2 text-[10.5px] tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {m.matchDate}
                        </td>
                        <td className="py-1.5 px-2 text-[10.5px] text-slate-700 dark:text-slate-300 min-w-[230px]">
                          {m.players
                            .map((p, pIdx) => `${p.playerName} (${p.totalPoints}p · ${tileSummaries[pIdx].totalTilesLeft}${bn ? 'টি' : 'T'})`)
                            .join(', ')}
                        </td>
                        <td className="py-1.5 px-2 text-center tabular-nums font-bold whitespace-nowrap">{m.rounds.length}</td>
                        <td className="py-1.5 px-2 whitespace-nowrap">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9.5px] font-extrabold ${
                              m.currentStatus === 'completed'
                                ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-400'
                                : 'bg-blue-600/15 text-blue-700 dark:text-blue-300'
                            }`}
                          >
                            {m.currentStatus.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-1.5 px-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setExpandedMatchId(isTilesExpanded ? null : m.matchId)}
                              className={`h-6 px-2 rounded border text-[10px] font-bold inline-flex items-center gap-1 transition-colors ${
                                isTilesExpanded
                                  ? 'bg-amber-500 text-white border-amber-500'
                                  : 'border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 hover:bg-amber-100'
                              }`}
                            >
                              <Layers className="w-3 h-3" />
                              {bn ? `গুটি (${totalMatchTiles})` : `Tiles (${totalMatchTiles})`}
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenMatchInScoreboard(m.matchId)}
                              className="h-6 px-2 rounded bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold inline-flex items-center gap-0.5"
                            >
                              <Play className="w-2.5 h-2.5 fill-current" />
                              {m.currentStatus === 'completed' ? (bn ? 'দেখুন' : 'View') : bn ? 'খেলুন' : 'Resume'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadMatchCsv(m)}
                              className="w-6 h-6 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 flex items-center justify-center"
                              title="Export CSV"
                            >
                              <Download className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={!canDelete}
                              onClick={() => setPendingDeleteMatch(m)}
                              className="w-6 h-6 rounded border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 disabled:opacity-35 flex items-center justify-center"
                              title={canDelete ? 'Delete Match' : 'Only Admin can delete completed matches'}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isTilesExpanded && (
                        <tr>
                          <td colSpan={6} className="p-2 bg-slate-50/70 dark:bg-slate-900/50">
                            {renderRemainingTilesPanel(m)}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Compact Tournament Archive & Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 w-full min-w-0">
        <section className="rounded-xl glass-panel border border-purple-200/70 dark:border-slate-800/70 p-2.5 shadow-sm min-w-0 overflow-hidden space-y-1.5">
          <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
            {bn ? 'টুর্নামেন্ট আর্কাইভ' : 'Tournament Archive'} ({tournaments.length})
          </h3>
          <div className="space-y-1.5 max-h-52 overflow-y-auto">
            {tournaments.map((trn) => (
              <div
                key={trn.tournamentId}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg glass-pastel-purple border border-purple-200/70 dark:border-slate-800 text-[10.5px]"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 dark:text-white truncate">{trn.tournamentName}</p>
                  <p className="text-[10px] text-slate-600 dark:text-slate-400">
                    {trn.totalTeams} Teams · {trn.fixtures.filter((f) => f.status === 'completed').length}/
                    {trn.fixtures.length} Done
                  </p>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setPendingDeleteTournament(trn)}
                    className="p-1 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 shrink-0"
                    title="Reset Tournament Slot Data"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl glass-panel border border-amber-200/70 dark:border-slate-800/70 p-2.5 shadow-sm min-w-0 overflow-hidden space-y-1.5">
          <h3 className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
            {bn ? 'অডিট ও সংশোধন লগ' : 'Score Corrections & Audit Logs'} ({auditLogs.length})
          </h3>
          <div className="space-y-1.5 max-h-52 overflow-y-auto text-[10.5px]">
            {auditLogs.length === 0 ? (
              <p className="text-slate-500 dark:text-slate-400">
                {bn ? 'এখনো কোনো অডিট লগ নেই।' : 'No audit events logged yet.'}
              </p>
            ) : (
              auditLogs.slice(0, 25).map((log) => (
                <div
                  key={log.auditId}
                  className="px-2.5 py-1.5 rounded-lg glass-pastel-amber border border-amber-200/70 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white truncate">{log.action}</span>
                    <span className="text-[9.5px] text-slate-500 tabular-nums shrink-0">
                      {formatLocalTimestamp(log.timestamp)}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">{log.summary}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <ConfirmModal
        isOpen={Boolean(pendingDeleteMatch)}
        danger
        title={bn ? 'ম্যাচ মুছে ফেলুন?' : 'Delete Match Record?'}
        message={
          pendingDeleteMatch
            ? `Are you sure you want to permanently remove "${pendingDeleteMatch.matchTitle}" from your workspace?`
            : ''
        }
        confirmLabel={bn ? 'হ্যাঁ, মুছুন' : 'Delete Match'}
        cancelLabel={bn ? 'বাতিল' : 'Cancel'}
        onCancel={() => setPendingDeleteMatch(null)}
        onConfirm={() => {
          if (pendingDeleteMatch) {
            onDeleteMatch(pendingDeleteMatch.matchId);
            setPendingDeleteMatch(null);
          }
        }}
      />

      <ConfirmModal
        isOpen={Boolean(pendingDeleteTournament)}
        danger
        title={bn ? 'টুর্নামেন্ট রিসেট করুন?' : 'Reset Tournament Record?'}
        message={
          pendingDeleteTournament
            ? `This will reset "${pendingDeleteTournament.tournamentName}" back to fresh empty slots and fixtures.`
            : ''
        }
        confirmLabel={bn ? 'রিসেট করুন' : 'Reset Tournament'}
        cancelLabel={bn ? 'বাতিল' : 'Cancel'}
        onCancel={() => setPendingDeleteTournament(null)}
        onConfirm={() => {
          if (pendingDeleteTournament) {
            onDeleteTournament(pendingDeleteTournament.tournamentId);
            setPendingDeleteTournament(null);
          }
        }}
      />
    </div>
  );
};
