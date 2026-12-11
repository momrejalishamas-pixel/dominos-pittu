import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Printer,
  RotateCcw,
  Table,
} from 'lucide-react';
import {
  computeMatchRemainingTilesSummary,
  computePlayerCareers,
  formatLocalTimestamp,
  formatTileLabel,
  isTeamCategory,
  isUnplayedBlankMatch,
} from '../../engine/scoringEngine';
import {
  computeLeagueStandings,
  formatCompactTournamentOption,
} from '../../engine/tournamentEngine';
import {
  AuditLogEntry,
  Language,
  MatchCategory,
  MatchRecord,
  TournamentRecord,
} from '../../types/domino';
import {
  exportReportCsv,
  exportReportExcel,
  exportReportPdf,
  ReportTableSpec,
} from '../../utils/reportGenerator';
import { CompactSelect } from '../common/CompactSelect';

interface ReportsHubModuleProps {
  language: Language;
  matches: MatchRecord[];
  tournaments: TournamentRecord[];
  auditLogs: AuditLogEntry[];
}

type ReportTypeId =
  | 'match_scorecard'
  | 'round_audit'
  | 'player_career'
  | 'format_records'
  | 'league_standings_tfr'
  | 'rotational_matrix'
  | 'team_2x2_knockout'
  | 'individual_knockout'
  | 'correction_audit_log'
  | 'ranking_leaderboard';

const REPORT_TYPES: { id: ReportTypeId; en: string; bn: string }[] = [
  { id: 'match_scorecard', en: 'Match Scorecard Summary', bn: 'ম্যাচ স্কোরকার্ড সারসংক্ষেপ' },
  { id: 'round_audit', en: 'Round Scoring & Tile Audit', bn: 'রাউন্ড স্কোরিং ও গুটি অডিট' },
  { id: 'player_career', en: 'Player Career Statistics', bn: 'খেলোয়াড় ক্যারিয়ার পরিসংখ্যান' },
  { id: 'format_records', en: 'Format Records (16/12/8/4)', bn: 'ফরম্যাট রেকর্ড (১৬/১২/৮/৪)' },
  { id: 'league_standings_tfr', en: 'Mix League & TFR Table', bn: 'মিক্স লিগ ও TFR টেবিল' },
  { id: 'rotational_matrix', en: 'Rotational Matrix Schedule', bn: 'রোটেশনাল ম্যাট্রিক্স শিডিউল' },
  { id: 'team_2x2_knockout', en: '2×2 Team KO Bracket', bn: '২×২ টিম নকআউট ব্র্যাকেট' },
  { id: 'individual_knockout', en: 'Individual KO Stage Report', bn: 'ইন্ডিভিজুয়াল নকআউট রিপোর্ট' },
  { id: 'correction_audit_log', en: 'Correction & Admin Audit Log', bn: 'সংশোধন ও অ্যাডমিন অডিট লগ' },
  { id: 'ranking_leaderboard', en: 'Ranking Points Leaderboard', bn: 'র‍্যাঙ্কিং পয়েন্ট লিডারবোর্ড' },
];

export const ReportsHubModule: React.FC<ReportsHubModuleProps> = ({
  language,
  matches,
  tournaments,
  auditLogs,
}) => {
  const bn = language === 'bn';
  const [reportType, setReportType] = useState<ReportTypeId>('match_scorecard');
  const [exporting, setExporting] = useState<string | null>(null);

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | MatchCategory>('all');
  const [tournamentId, setTournamentId] = useState<string>('all');
  const [groupFilter, setGroupFilter] = useState<'all' | 'GA' | 'GB' | 'GC' | 'GD'>('all');
  const [formatFilter, setFormatFilter] = useState<'all' | '16' | '12' | '8' | '4'>('all');
  const [playerQuery, setPlayerQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'live' | 'scheduled'>('all');

  const filteredMatches = useMemo(() => {
    const q = playerQuery.trim().toLowerCase();
    return matches.filter((m) => {
      if (isUnplayedBlankMatch(m)) return false;
      if (dateFrom && m.matchDate < dateFrom) return false;
      if (dateTo && m.matchDate > dateTo) return false;
      if (categoryFilter !== 'all' && m.matchType !== categoryFilter) return false;
      if (tournamentId !== 'all' && m.tournamentId !== tournamentId) return false;
      if (statusFilter !== 'all' && m.currentStatus !== statusFilter) return false;
      if (groupFilter !== 'all' && !m.players.some((p) => p.groupName === groupFilter)) return false;
      if (formatFilter !== 'all') {
        const s = `${m.tournamentType || ''} ${m.stageLabel || ''} ${m.scheduleLabel || ''}`.toLowerCase();
        if (formatFilter === '16' && !s.includes('16')) return false;
        if (formatFilter === '12' && !s.includes('12')) return false;
        if (formatFilter === '8' && !s.includes('8') && !s.includes('quarter')) return false;
        if (formatFilter === '4' && !m.isGrandFinale && !s.includes('final')) return false;
      }
      if (q && !m.players.some((p) => p.playerName.toLowerCase().includes(q)) && !m.matchTitle.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [matches, dateFrom, dateTo, categoryFilter, tournamentId, statusFilter, groupFilter, formatFilter, playerQuery]);

  const activeTournament = useMemo(() => {
    if (tournamentId !== 'all') {
      return tournaments.find((t) => t.tournamentId === tournamentId) || tournaments[0];
    }
    if (reportType === 'team_2x2_knockout') {
      return tournaments.find((t) => t.tournamentType.startsWith('team_knockout')) || tournaments[0];
    }
    if (reportType === 'individual_knockout') {
      return tournaments.find((t) => t.tournamentType.startsWith('individual_knockout')) || tournaments[0];
    }
    if (reportType === 'league_standings_tfr' || reportType === 'rotational_matrix') {
      return tournaments.find((t) => t.tournamentType.startsWith('rotational_league')) || tournaments[0];
    }
    return tournaments[0];
  }, [tournaments, tournamentId, reportType]);

  const reportSpec: ReportTableSpec = useMemo(() => {
    const dateRange = `${dateFrom || 'All Dates'} to ${dateTo || 'Present'}`;
    const q = playerQuery.trim().toLowerCase();
    const careers = computePlayerCareers(filteredMatches).filter((c) =>
      !q ? true : c.playerName.toLowerCase().includes(q)
    );

    switch (reportType) {
      case 'match_scorecard': {
        const rows = filteredMatches.map((m) => {
          const tSums = computeMatchRemainingTilesSummary(m);
          return [
            m.matchDate,
            m.matchTitle,
            m.matchType,
            m.rounds.length,
            `${m.players[0].playerName} (${m.players[0].totalPoints}p · ${tSums[0].totalTilesLeft}T)`,
            `${m.players[1].playerName} (${m.players[1].totalPoints}p · ${tSums[1].totalTilesLeft}T)`,
            `${m.players[2].playerName} (${m.players[2].totalPoints}p · ${tSums[2].totalTilesLeft}T)`,
            `${m.players[3].playerName} (${m.players[3].totalPoints}p · ${tSums[3].totalTilesLeft}T)`,
            m.finalResults?.winningTeamName || m.finalResults?.winnerNames.join(' & ') || m.currentStatus.toUpperCase(),
          ];
        });
        return {
          title: 'Match Scorecard Summary Report',
          subtitle: `${filteredMatches.length} Matches Included`,
          dateRange,
          columns: ['Date', 'Match Title', 'Category', 'Rounds', 'Player 1', 'Player 2', 'Player 3', 'Player 4', 'Result / Winner'],
          rows,
          summaryLines: [
            `Total Matches: ${filteredMatches.length}`,
            `Completed Matches: ${filteredMatches.filter((m) => m.currentStatus === 'completed').length}`,
            `Team Matches: ${filteredMatches.filter((m) => isTeamCategory(m.matchType)).length}`,
          ],
          fileNameBase: 'dominos_pittu_match_scorecards',
        };
      }

      case 'round_audit': {
        const formatCellWithTiles = (pName: string, pts: number, tiles?: string[]) => {
          const tList = Array.isArray(tiles) ? tiles : [];
          return tList.length > 0
            ? `${pName}: ${pts}p [${tList.length}T: ${tList.map(formatTileLabel).join(' ')}]`
            : `${pName}: ${pts}p`;
        };
        const rows: (string | number)[][] = [];
        for (const m of filteredMatches) {
          for (const r of m.rounds) {
            rows.push([
              m.matchDate,
              m.matchTitle,
              `R${r.roundNumber}${r.isTieBreaker ? ' (TB)' : ''}`,
              r.roundEvent.toUpperCase(),
              formatCellWithTiles(m.players[0].playerName, r.cells[0].points, r.cells[0].selectedTiles),
              formatCellWithTiles(m.players[1].playerName, r.cells[1].points, r.cells[1].selectedTiles),
              formatCellWithTiles(m.players[2].playerName, r.cells[2].points, r.cells[2].selectedTiles),
              formatCellWithTiles(m.players[3].playerName, r.cells[3].points, r.cells[3].selectedTiles),
            ]);
          }
        }
        return {
          title: 'Round-by-Round Scoring Audit',
          subtitle: `${rows.length} Rounds Logged`,
          dateRange,
          columns: ['Date', 'Match', 'Round', 'Event', 'P1 Pts', 'P2 Pts', 'P3 Pts', 'P4 Pts'],
          rows,
          summaryLines: [
            `Total Rounds Audited: ${rows.length}`,
            `MIT Rounds: ${rows.filter((r) => r[3] === 'MIT').length}`,
            `Hold Rounds: ${rows.filter((r) => r[3] === 'HOLD').length}`,
            `Void Rounds: ${rows.filter((r) => r[3] === 'VOID' || r[3] === 'FOUR_DOUBLES').length}`,
          ],
          fileNameBase: 'dominos_pittu_round_audit',
        };
      }

      case 'player_career': {
        return {
          title: 'Player Career Statistics Report',
          subtitle: `${careers.length} Ranked Players`,
          dateRange,
          columns: ['Rank', 'Player Name', 'Matches', 'Wins', 'Losses', 'Win %', 'Avg Score', 'Best', 'MIT', 'Hold', 'Ranking Pts'],
          rows: careers.map((c, idx) => [
            idx + 1,
            c.playerName,
            c.totalMatches,
            c.totalWins,
            c.totalLosses,
            `${c.winPercentage.toFixed(1)}%`,
            c.averageScore.toFixed(1),
            c.bestScore ?? '-',
            c.totalMit,
            c.totalHold,
            c.rankingPoints.toFixed(2),
          ]),
          summaryLines: [
            `Total Players Evaluated: ${careers.length}`,
            careers[0] ? `Top Ranked Player: ${careers[0].playerName} (${careers[0].rankingPoints.toFixed(2)} RP)` : 'No players yet',
          ],
          fileNameBase: 'dominos_pittu_player_careers',
        };
      }

      case 'format_records': {
        return {
          title: 'Format-Wise Records (16P / 12P / 8P / 4P)',
          subtitle: 'Career Split Across Tournament Stages',
          dateRange,
          columns: ['Player', '16P M/W (RP)', '12P M/W (RP)', '8P M/W (RP)', '4P/Final M/W (RP)', 'Total RP'],
          rows: careers.map((c) => [
            c.playerName,
            `${c.formatBreakdown.f16.matches}/${c.formatBreakdown.f16.wins} (${c.formatBreakdown.f16.rankingPoints.toFixed(2)})`,
            `${c.formatBreakdown.f12.matches}/${c.formatBreakdown.f12.wins} (${c.formatBreakdown.f12.rankingPoints.toFixed(2)})`,
            `${c.formatBreakdown.f8.matches}/${c.formatBreakdown.f8.wins} (${c.formatBreakdown.f8.rankingPoints.toFixed(2)})`,
            `${c.formatBreakdown.f4.matches}/${c.formatBreakdown.f4.wins} (${c.formatBreakdown.f4.rankingPoints.toFixed(2)})`,
            c.rankingPoints.toFixed(2),
          ]),
          summaryLines: [`Format matrix generated for ${careers.length} players.`],
          fileNameBase: 'dominos_pittu_format_records',
        };
      }

      case 'league_standings_tfr': {
        const trn = activeTournament;
        const standings = trn
          ? computeLeagueStandings(trn, matches, trn.currentStage || 1, trn.rulesConfig.tfrFormula)
          : [];
        return {
          title: `League Standings & TFR — ${trn?.tournamentName || 'League'}`,
          subtitle: `Stage ${trn?.currentStage || 1} · Formula: ${trn?.rulesConfig.tfrFormula || 'ranking_avg'}`,
          dateRange,
          columns: ['Rank', 'Slot', 'Player / Team', 'Group', 'Matches', 'Wins', 'Penalty Pts', 'Ranking Pts', 'TFR', 'Status'],
          rows: standings.map((s) => [
            s.rank,
            `#${s.slotNumber}`,
            s.teamName,
            s.groupName,
            s.matches,
            s.wins,
            s.totalPoints,
            s.rankingPoints.toFixed(2),
            s.tfr.toFixed(3),
            s.status,
          ]),
          summaryLines: [
            `Tournament: ${trn?.tournamentName || 'None'}`,
            `Qualified Slots: ${standings.filter((s) => s.status === 'Qualified').length}`,
          ],
          fileNameBase: 'dominos_pittu_league_standings',
        };
      }

      case 'rotational_matrix': {
        const trn = activeTournament;
        const fixtures = trn?.fixtures || [];
        return {
          title: `Rotational Mix Matrix — ${trn?.tournamentName || 'League'}`,
          subtitle: `${fixtures.length} Scheduled Tables`,
          dateRange,
          columns: ['Match #', 'Stage / Block', 'Table', 'Participants', 'Status', 'Winner'],
          rows: fixtures.map((f) => [
            f.matchNumber,
            `Stage ${f.stageNumber || 1} · Block ${f.blockNumber || 1}`,
            `Table ${f.tableNumber || f.matchNumber}`,
            f.participantNames.join(' | '),
            f.status.toUpperCase(),
            f.winnerLabel || '-',
          ]),
          summaryLines: [`Total Matrix Tables: ${fixtures.length}`],
          fileNameBase: 'dominos_pittu_rotational_matrix',
        };
      }

      case 'team_2x2_knockout': {
        const trn = tournaments.find(
          (t) =>
            (tournamentId === 'all' || t.tournamentId === tournamentId) &&
            t.tournamentType.startsWith('team_knockout')
        );
        const fixtures = trn?.fixtures || [];
        return {
          title: `2×2 Team Knockout Bracket — ${trn?.tournamentName || '2×2 Knockout'}`,
          subtitle: `${trn?.totalTeams || 0} Teams · No Bye Bracket`,
          dateRange,
          columns: ['Match #', 'Round', 'Team A', 'Team B', 'Status', 'Score Summary', 'Winner'],
          rows: fixtures.map((f) => [
            `M${String(f.matchNumber).padStart(2, '0')}`,
            f.roundName,
            f.teamAName || f.participantNames[0] || '-',
            f.teamBName || f.participantNames[1] || '-',
            f.status.toUpperCase(),
            f.scoreSummary || '-',
            f.winnerLabel || '-',
          ]),
          summaryLines: [
            `Champion: ${trn?.champion || 'Pending Grand Final'}`,
            `Runner-Up: ${trn?.runnerUp || 'Pending Grand Final'}`,
          ],
          fileNameBase: 'dominos_pittu_2x2_knockout',
        };
      }

      case 'individual_knockout': {
        const trn = tournaments.find(
          (t) =>
            (tournamentId === 'all' || t.tournamentId === tournamentId) &&
            t.tournamentType.startsWith('individual_knockout')
        );
        const fixtures = trn?.fixtures || [];
        return {
          title: `Individual Knockout Report — ${trn?.tournamentName || 'Individual KO'}`,
          subtitle: `${trn?.totalPlayers || 0} Players`,
          dateRange,
          columns: ['Match #', 'Round', 'Table Players', 'Status', 'Top-2 Qualified'],
          rows: fixtures.map((f) => [
            f.matchNumber,
            f.roundName,
            f.participantNames.join(', '),
            f.status.toUpperCase(),
            f.winnerLabel || '-',
          ]),
          summaryLines: [`Champion: ${trn?.champion || 'In Progress'}`],
          fileNameBase: 'dominos_pittu_individual_ko',
        };
      }

      case 'correction_audit_log': {
        return {
          title: 'Score Correction & Admin Audit Log',
          subtitle: `${auditLogs.length} Audit Events`,
          dateRange,
          columns: ['Timestamp', 'Actor', 'Action', 'Target', 'Summary'],
          rows: auditLogs.map((l) => [
            formatLocalTimestamp(l.timestamp),
            l.actorEmail || l.actorUid,
            l.action,
            l.targetPath,
            l.summary,
          ]),
          summaryLines: [`Total Logged Audit Actions: ${auditLogs.length}`],
          fileNameBase: 'dominos_pittu_audit_logs',
        };
      }

      case 'ranking_leaderboard':
      default: {
        return {
          title: 'Official Ranking Points Leaderboard',
          subtitle: '0–120+ Official Point Chart Aggregation',
          dateRange,
          columns: ['Rank', 'Player', 'Matches', 'Wins', 'Avg Penalty', 'MIT', 'Hold', 'Ranking Points'],
          rows: careers.map((c, idx) => [
            idx + 1,
            c.playerName,
            c.totalMatches,
            c.totalWins,
            c.averageScore.toFixed(1),
            c.totalMit,
            c.totalHold,
            c.rankingPoints.toFixed(2),
          ]),
          summaryLines: [`Leaderboard contains ${careers.length} ranked competitors.`],
          fileNameBase: 'dominos_pittu_ranking_leaderboard',
        };
      }
    }
  }, [
    reportType,
    filteredMatches,
    tournaments,
    activeTournament,
    auditLogs,
    dateFrom,
    dateTo,
    playerQuery,
    tournamentId,
  ]);

  const handleExport = async (kind: 'pdf' | 'excel' | 'csv') => {
    setExporting(kind);
    try {
      if (kind === 'pdf') await exportReportPdf(reportSpec);
      else if (kind === 'excel') await exportReportExcel(reportSpec);
      else exportReportCsv(reportSpec);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-2.5 sm:space-y-3 w-full min-w-0">
      <section className="rounded-xl glass-panel border border-purple-200/70 dark:border-slate-800/70 p-2 sm:p-3 shadow-sm no-print min-w-0 overflow-hidden space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg glass-pastel-purple border border-purple-200 text-purple-700 dark:text-purple-400 flex items-center justify-center shrink-0">
              <Table className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-tight truncate">
                {bn ? 'অফিসিয়াল রিপোর্টস হাব' : 'Official Reports Hub'}
              </h1>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {bn ? '১০টি রিপোর্ট · PDF, Excel ও CSV এক্সপোর্ট' : '10 Templates · A4 PDF, Excel & CSV Export'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1 w-full sm:w-auto">
            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => void handleExport('pdf')}
              className="h-7 px-2 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap disabled:opacity-60"
            >
              <FileText className="w-3 h-3 shrink-0" />
              <span>{exporting === 'pdf' ? '...' : 'PDF'}</span>
            </button>
            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => void handleExport('excel')}
              className="h-7 px-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap disabled:opacity-60"
            >
              <FileSpreadsheet className="w-3 h-3 shrink-0" />
              <span>{exporting === 'excel' ? '...' : 'Excel'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExport('csv')}
              className="h-7 px-2 rounded-md bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 text-white text-[10px] font-bold inline-flex items-center justify-center whitespace-nowrap"
            >
              CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-[10px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <Printer className="w-3 h-3 shrink-0" />
              <span>{bn ? 'প্রিন্ট' : 'Print'}</span>
            </button>
          </div>
        </div>

        {/* Compact Report Template + Filters */}
        <div className="pt-1.5 border-t border-slate-200/60 dark:border-slate-800/70 grid grid-cols-2 lg:grid-cols-4 gap-1.5">
          <div className="col-span-2">
            <label className="block text-[9.5px] font-bold uppercase text-slate-500 mb-0.5">
              {bn ? 'রিপোর্ট টেমপ্লেট (১০টি)' : 'Report Template (10 Types)'}
            </label>
            <CompactSelect
              value={reportType}
              onChange={(val) => setReportType(val as ReportTypeId)}
              modalTitle={bn ? 'রিপোর্ট টেমপ্লেট বাছাই' : 'Select Report Template'}
              ariaLabel="Report template"
              className="w-full h-7 px-2 text-[11px] font-bold rounded-md border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-950 text-slate-900 dark:text-white"
              options={REPORT_TYPES.map((rt, index) => ({
                value: rt.id,
                label: bn ? rt.bn : rt.en,
                badge: String(index + 1).padStart(2, '0'),
              }))}
            />
          </div>

          <div className="min-w-0">
            <label className="block text-[9.5px] font-bold uppercase text-slate-500 mb-0.5">
              {bn ? 'টুর্নামেন্ট' : 'Tournament'}
            </label>
            <CompactSelect
              value={tournamentId}
              onChange={setTournamentId}
              modalTitle={bn ? 'টুর্নামেন্ট বাছাই' : 'Select Tournament'}
              ariaLabel="Tournament filter"
              className="w-full h-7 px-2 text-[10.5px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-950 text-slate-900 dark:text-white"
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
          </div>

          <div className="min-w-0">
            <label className="block text-[9.5px] font-bold uppercase text-slate-500 mb-0.5">
              {bn ? 'ক্যাটাগরি' : 'Category'}
            </label>
            <CompactSelect
              value={categoryFilter}
              onChange={(val) => setCategoryFilter(val as 'all' | MatchCategory)}
              modalTitle={bn ? 'ক্যাটাগরি বাছাই' : 'Select Category'}
              ariaLabel="Category filter"
              className="w-full h-7 px-2 text-[10.5px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-950 text-slate-900 dark:text-white"
              options={[
                { value: 'all', label: bn ? 'সব ক্যাটাগরি' : 'All Categories' },
                { value: 'individual', label: '1v1v1v1 Individual', badge: '1v1' },
                { value: 'rotational_league', label: 'Mix League', badge: 'MIX' },
                { value: 'individual_knockout', label: 'Ind. Knockout', badge: 'KO' },
                { value: 'team_friendly', label: '2×2 Team', badge: '2×2' },
                { value: 'team_knockout', label: '2×2 Knockout', badge: 'TKO' },
              ]}
            />
          </div>

          <div className="min-w-0">
            <label className="block text-[9.5px] font-bold uppercase text-slate-500 mb-0.5">Date From</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full h-7 px-1.5 text-[10.5px] rounded-md border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>

          <div className="min-w-0">
            <label className="block text-[9.5px] font-bold uppercase text-slate-500 mb-0.5">Date To</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full h-7 px-1.5 text-[10.5px] rounded-md border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>

          <div className="min-w-0">
            <label className="block text-[9.5px] font-bold uppercase text-slate-500 mb-0.5">Size & Group</label>
            <div className="grid grid-cols-2 gap-1">
              <CompactSelect
                value={formatFilter}
                onChange={(val) => setFormatFilter(val as 'all' | '16' | '12' | '8' | '4')}
                modalTitle={bn ? 'সাইজ বাছাই' : 'Select Size'}
                ariaLabel="Size filter"
                className="h-7 px-1.5 text-[10.5px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-950 text-slate-900 dark:text-white"
                options={[
                  { value: 'all', label: 'All Size' },
                  { value: '16', label: '16P / 16T', badge: '16' },
                  { value: '12', label: '12P / 12T', badge: '12' },
                  { value: '8', label: '8P / 8T', badge: '8' },
                  { value: '4', label: '4P / Final', badge: '4' },
                ]}
              />
              <CompactSelect
                value={groupFilter}
                onChange={(val) => setGroupFilter(val as 'all' | 'GA' | 'GB' | 'GC' | 'GD')}
                modalTitle={bn ? 'গ্রুপ বাছাই' : 'Select Group'}
                ariaLabel="Group filter"
                className="h-7 px-1.5 text-[10.5px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-950 text-slate-900 dark:text-white"
                options={[
                  { value: 'all', label: 'All Grp' },
                  { value: 'GA', label: 'Group A', badge: 'GA' },
                  { value: 'GB', label: 'Group B', badge: 'GB' },
                  { value: 'GC', label: 'Group C', badge: 'GC' },
                  { value: 'GD', label: 'Group D', badge: 'GD' },
                ]}
              />
            </div>
          </div>

          <div className="min-w-0">
            <label className="block text-[9.5px] font-bold uppercase text-slate-500 mb-0.5">Player / Status</label>
            <div className="flex items-center gap-1 min-w-0">
              <input
                type="text"
                value={playerQuery}
                onChange={(e) => setPlayerQuery(e.target.value)}
                placeholder="Player..."
                className="min-w-0 flex-1 h-7 px-2 text-[10.5px] rounded-md border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
              <CompactSelect
                value={statusFilter}
                onChange={(val) => setStatusFilter(val as 'all' | 'completed' | 'live' | 'scheduled')}
                modalTitle={bn ? 'অবস্থা বাছাই' : 'Select Status'}
                ariaLabel="Status filter"
                className="h-7 px-2 text-[10.5px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-950 text-slate-900 dark:text-white shrink-0"
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'completed', label: bn ? 'সম্পন্ন (Done)' : 'Done' },
                  { value: 'live', label: bn ? 'চলমান (Live)' : 'Live' },
                ]}
              />
              <button
                type="button"
                onClick={() => {
                  setDateFrom('');
                  setDateTo('');
                  setCategoryFilter('all');
                  setTournamentId('all');
                  setGroupFilter('all');
                  setFormatFilter('all');
                  setPlayerQuery('');
                  setStatusFilter('all');
                }}
                className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0"
                title="Reset Filters"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Compact Live Preview Table */}
      <section className="rounded-xl glass-panel border border-sky-200/70 dark:border-slate-800/70 p-2 sm:p-3 shadow-sm min-w-0 overflow-hidden space-y-2">
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200/70 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">{reportSpec.title}</h2>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              {reportSpec.subtitle} · {reportSpec.dateRange}
            </p>
          </div>
          <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-bold tabular-nums shrink-0">
            {reportSpec.rows.length} rows
          </span>
        </div>

        <div className="w-full min-w-0 overflow-x-auto">
          <table className="w-full text-[11px] text-left">
            <thead className="bg-gradient-to-r from-sky-100/85 via-emerald-50/85 to-purple-100/85 dark:from-slate-800 dark:via-slate-800 dark:to-slate-800 text-[10px] text-slate-700 dark:text-slate-200 uppercase">
              <tr>
                {reportSpec.columns.map((col) => (
                  <th key={col} className="py-1.5 px-2 font-bold whitespace-nowrap">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {reportSpec.rows.length === 0 ? (
                <tr>
                  <td colSpan={reportSpec.columns.length} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    {bn ? 'এই রিপোর্টের জন্য কোনো ডেটা পাওয়া যায়নি।' : 'No rows available for the selected report & filters.'}
                  </td>
                </tr>
              ) : (
                reportSpec.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-white/60 dark:hover:bg-slate-800/40">
                    {row.map((val, cIdx) => (
                      <td key={cIdx} className="py-1.5 px-2 tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {val}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="pt-1.5 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-slate-600 dark:text-slate-300">
          {reportSpec.summaryLines.map((line, i) => (
            <span key={i} className="font-bold">
              • {line}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
};
