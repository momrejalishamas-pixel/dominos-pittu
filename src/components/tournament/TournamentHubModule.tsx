import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Edit3,
  Grid,
  Lock,
  Play,
  Sliders,
  Trophy,
  Users,
} from 'lucide-react';
import {
  computeLeagueStandings,
  generateRotationalMixStageFixtures,
} from '../../engine/tournamentEngine';
import {
  Language,
  MatchRecord,
  TfrFormulaMode,
  TournamentFixture,
  TournamentRecord,
} from '../../types/domino';
import { CompactSelect } from '../common/CompactSelect';
import { ConfirmModal } from '../common/ConfirmModal';

interface TournamentHubModuleProps {
  language: Language;
  isAdmin?: boolean;
  adminUpiId?: string;
  league16: TournamentRecord;
  league12: TournamentRecord;
  league8: TournamentRecord;
  indKo16: TournamentRecord;
  indKo8: TournamentRecord;
  matches: MatchRecord[];
  onUpdateTournament: (trn: TournamentRecord) => void;
  onLaunchFixtureInScoreboard: (trn: TournamentRecord, fixture: TournamentFixture) => void;
}

type HubSection = 'league' | 'individual_ko';
type LeagueSize = 16 | 12 | 8;
type LeagueTab = 'roster' | 'matrix' | 'standings';

export const TournamentHubModule: React.FC<TournamentHubModuleProps> = ({
  language,
  league16,
  league12,
  league8,
  indKo16,
  indKo8,
  matches,
  onUpdateTournament,
  onLaunchFixtureInScoreboard,
}) => {
  const bn = language === 'bn';
  const [section, setSection] = useState<HubSection>('league');
  const [leagueSize, setLeagueSize] = useState<LeagueSize>(16);
  const [leagueTab, setLeagueTab] = useState<LeagueTab>('roster');
  const [activeMatrixStage, setActiveMatrixStage] = useState<number>(1);
  const [indKoSize, setIndKoSize] = useState<16 | 8>(16);
  const [editingSlot, setEditingSlot] = useState<{ slotNumber: number; name: string } | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    action: () => void;
  } | null>(null);

  // Strictly isolated tournament instance per initial size
  const activeLeague = leagueSize === 16 ? league16 : leagueSize === 12 ? league12 : league8;
  const activeIndKo = indKoSize === 16 ? indKo16 : indKo8;

  const groupBuckets = useMemo(() => {
    const groups: {
      code: 'GA' | 'GB' | 'GC' | 'GD';
      label: string;
      headerBg: string;
      pastelClass: string;
    }[] = [
      { code: 'GA', label: 'GROUP A', headerBg: 'bg-sky-600 text-white', pastelClass: 'glass-pastel-sky border-sky-200/80 dark:border-sky-800/70' },
      { code: 'GB', label: 'GROUP B', headerBg: 'bg-emerald-600 text-white', pastelClass: 'glass-pastel-emerald border-emerald-200/80 dark:border-emerald-800/70' },
      { code: 'GC', label: 'GROUP C', headerBg: 'bg-amber-500 text-slate-950', pastelClass: 'glass-pastel-amber border-amber-200/80 dark:border-amber-800/70' },
      { code: 'GD', label: 'GROUP D', headerBg: 'bg-purple-600 text-white', pastelClass: 'glass-pastel-purple border-purple-200/80 dark:border-purple-800/70' },
    ];
    return groups.map((g) => ({
      ...g,
      slots: activeLeague.slots.filter((s) => s.groupName === g.code),
    }));
  }, [activeLeague.slots]);

  const stageMatrixFixtures = useMemo(() => {
    return activeLeague.fixtures.filter(
      (f) => !f.isGrandFinale && (f.stageNumber || f.roundNumber) === activeMatrixStage
    );
  }, [activeLeague.fixtures, activeMatrixStage]);

  const stageBlocks = useMemo(() => {
    const map = new Map<number, TournamentFixture[]>();
    for (const f of stageMatrixFixtures) {
      const b = f.blockNumber || 1;
      if (!map.has(b)) map.set(b, []);
      map.get(b)!.push(f);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [stageMatrixFixtures]);

  const standings = useMemo(() => {
    return computeLeagueStandings(
      activeLeague,
      matches,
      activeMatrixStage,
      activeLeague.rulesConfig.tfrFormula
    );
  }, [activeLeague, matches, activeMatrixStage]);

  const handleSaveSlotName = (trn: TournamentRecord) => {
    if (!editingSlot) return;
    const trimmed = editingSlot.name.trim();
    if (!trimmed) return;
    const updatedSlots = trn.slots.map((s) =>
      s.slotNumber === editingSlot.slotNumber ? { ...s, player1Name: trimmed, teamName: trimmed } : s
    );
    const updatedFixtures = trn.fixtures.map((f) => ({
      ...f,
      participantNames: f.slotNumbers.map(
        (num) => updatedSlots.find((s) => s.slotNumber === num)?.player1Name || `Player ${num}`
      ),
    }));
    onUpdateTournament({
      ...trn,
      slots: updatedSlots,
      fixtures: updatedFixtures,
      updatedAtIso: new Date().toISOString(),
    });
    setEditingSlot(null);
  };

  const handleAdvanceLeagueStage = () => {
    const cutCount = standings.length > 4 ? standings.length - 4 : 4;
    const qualifiedSlots = standings.slice(0, cutCount).map((s) => s.slotNumber);
    const nextStageNum = activeMatrixStage + 1;

    if (qualifiedSlots.length === 4) {
      const gfFixture: TournamentFixture = {
        fixtureId: `${activeLeague.tournamentId}_gf`,
        matchNumber: activeLeague.fixtures.length + 1,
        roundNumber: nextStageNum,
        stageNumber: nextStageNum,
        roundName: 'Grand Final · Final 4',
        slotNumbers: qualifiedSlots,
        participantNames: qualifiedSlots.map(
          (n) => activeLeague.slots.find((s) => s.slotNumber === n)?.player1Name || `Player ${n}`
        ),
        matchDate: activeLeague.startDate,
        matchTime: 'Grand Final',
        matchOrder: activeLeague.fixtures.length + 1,
        status: 'scheduled',
        isGrandFinale: true,
      };
      onUpdateTournament({
        ...activeLeague,
        currentStage: nextStageNum,
        finalistSlotNumbers: qualifiedSlots,
        fixtures: [
          ...activeLeague.fixtures.filter((f) => !f.isGrandFinale),
          gfFixture,
        ],
        updatedAtIso: new Date().toISOString(),
      });
      setActiveMatrixStage(nextStageNum);
      setLeagueTab('matrix');
      return;
    }

    if (qualifiedSlots.length === 12 || qualifiedSlots.length === 8) {
      const nextFixtures = generateRotationalMixStageFixtures(
        activeLeague.tournamentId,
        nextStageNum,
        qualifiedSlots,
        activeLeague.slots,
        activeLeague.startDate
      );
      const otherFixtures = activeLeague.fixtures.filter(
        (f) => (f.stageNumber || f.roundNumber) !== nextStageNum
      );
      onUpdateTournament({
        ...activeLeague,
        currentStage: nextStageNum,
        ...(nextStageNum === 2 ? { activeSlotNumbersStage2: qualifiedSlots } : { activeSlotNumbersStage3: qualifiedSlots }),
        fixtures: [...otherFixtures, ...nextFixtures],
        updatedAtIso: new Date().toISOString(),
      });
      setActiveMatrixStage(nextStageNum);
      setLeagueTab('matrix');
    }
  };

  const expectedStages = leagueSize === 16 ? [1, 2, 3] : leagueSize === 12 ? [1, 2] : [1];
  const finalStageNum = leagueSize === 16 ? 4 : leagueSize === 12 ? 3 : 2;
  const isFinalView = activeMatrixStage === finalStageNum;

  const getStageTeamCount = (st: number) => Math.max(4, leagueSize - (st - 1) * 4);
  const getStageTableCount = (teamCount: number) =>
    teamCount === 16 ? 64 : teamCount === 12 ? 36 : 16;

  const hasStageFixtures = (st: number) =>
    activeLeague.fixtures.some((f) => !f.isGrandFinale && (f.stageNumber || f.roundNumber) === st);

  const latestUnlockedStage = Math.max(
    1,
    ...expectedStages.filter((st) => hasStageFixtures(st))
  );

  const finalistSourceStandings = useMemo(() => {
    return computeLeagueStandings(
      activeLeague,
      matches,
      latestUnlockedStage,
      activeLeague.rulesConfig.tfrFormula
    );
  }, [activeLeague, matches, latestUnlockedStage]);

  const handleUnlockStage = (targetStage: number) => {
    let updated = activeLeague;
    for (let st = 2; st <= targetStage; st++) {
      const exists = updated.fixtures.some(
        (f) => !f.isGrandFinale && (f.stageNumber || f.roundNumber) === st
      );
      if (exists) continue;
      const prevStandings = computeLeagueStandings(
        updated,
        matches,
        st - 1,
        updated.rulesConfig.tfrFormula
      );
      const nextSize = getStageTeamCount(st);
      const qualifiedSlots = prevStandings.slice(0, nextSize).map((s) => s.slotNumber);
      const nextFixtures = generateRotationalMixStageFixtures(
        updated.tournamentId,
        st,
        qualifiedSlots,
        updated.slots,
        updated.startDate
      );
      updated = {
        ...updated,
        currentStage: Math.max(updated.currentStage || 1, st),
        ...(st === 2
          ? { activeSlotNumbersStage2: qualifiedSlots }
          : { activeSlotNumbersStage3: qualifiedSlots }),
        fixtures: [
          ...updated.fixtures.filter((f) => f.isGrandFinale || (f.stageNumber || f.roundNumber) !== st),
          ...nextFixtures,
        ],
        updatedAtIso: new Date().toISOString(),
      };
    }
    onUpdateTournament(updated);
    setActiveMatrixStage(targetStage);
  };

  const grandFinalFixture = activeLeague.fixtures.find((f) => f.isGrandFinale);

  const handlePlayGrandFinal = () => {
    if (grandFinalFixture && grandFinalFixture.slotNumbers.length === 4) {
      onLaunchFixtureInScoreboard(activeLeague, grandFinalFixture);
      return;
    }
    const finalistSlots = finalistSourceStandings.slice(0, 4).map((s) => s.slotNumber);
    const gfFixture: TournamentFixture = {
      fixtureId: `${activeLeague.tournamentId}_gf`,
      matchNumber: activeLeague.fixtures.length + 1,
      roundNumber: finalStageNum,
      stageNumber: finalStageNum,
      roundName: 'Grand Final · Final 4',
      slotNumbers: finalistSlots,
      participantNames: finalistSlots.map(
        (n) => activeLeague.slots.find((s) => s.slotNumber === n)?.player1Name || `Player ${n}`
      ),
      matchDate: activeLeague.startDate,
      matchTime: 'Grand Final',
      matchOrder: activeLeague.fixtures.length + 1,
      status: 'scheduled',
      isGrandFinale: true,
    };
    const updatedLeague: TournamentRecord = {
      ...activeLeague,
      currentStage: finalStageNum,
      finalistSlotNumbers: finalistSlots,
      fixtures: [...activeLeague.fixtures.filter((f) => !f.isGrandFinale), gfFixture],
      updatedAtIso: new Date().toISOString(),
    };
    onUpdateTournament(updatedLeague);
    onLaunchFixtureInScoreboard(updatedLeague, gfFixture);
  };

  const renderGrandFinalPanel = () => (
    <div className="space-y-2.5 pt-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
            Grand Final ({activeLeague.tournamentName})
          </h3>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            Final 4 Battle · Set Grand Final Target
          </p>
        </div>

        <div className="grid grid-cols-5 gap-1">
          {[50, 100, 125, 150, 200].map((pts) => (
            <button
              key={pts}
              type="button"
              onClick={() =>
                onUpdateTournament({
                  ...activeLeague,
                  grandFinalTarget: pts,
                  updatedAtIso: new Date().toISOString(),
                })
              }
              className={`h-6 px-2 rounded-md text-[10px] font-bold tabular-score transition-colors ${
                activeLeague.grandFinalTarget === pts
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'border border-amber-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900 text-slate-700 dark:text-slate-300'
              }`}
            >
              {pts}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {(grandFinalFixture?.slotNumbers.length
          ? grandFinalFixture.slotNumbers
          : finalistSourceStandings.slice(0, 4).map((s) => s.slotNumber)
        ).map((sNum, idx) => {
          const slot = activeLeague.slots.find((s) => s.slotNumber === sNum);
          const finalistClasses = [
            'glass-pastel-sky border-sky-200 dark:border-sky-800',
            'glass-pastel-emerald border-emerald-200 dark:border-emerald-800',
            'glass-pastel-amber border-amber-200 dark:border-amber-800',
            'glass-pastel-purple border-purple-200 dark:border-purple-800',
          ];
          return (
            <div
              key={sNum}
              className={`rounded-lg border p-2 ${finalistClasses[idx % 4]}`}
            >
              <div className="text-[9.5px] font-bold text-amber-700 dark:text-amber-400">
                Finalist {idx + 1} · {slot?.groupName || '—'}
              </div>
              <div className="text-xs font-extrabold text-slate-900 dark:text-white mt-0.5 truncate">
                {slot?.player1Name || `Player ${sNum}`}
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-lg glass-pastel-amber border border-amber-200/80 dark:border-slate-800 p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
        <div className="truncate">
          <span className="font-bold text-slate-600 dark:text-slate-400">1st Prize:</span>{' '}
          <span className="font-semibold text-slate-900 dark:text-white">
            {activeLeague.rulesConfig.prizeChampion}
          </span>
        </div>
        <div className="truncate">
          <span className="font-bold text-slate-600 dark:text-slate-400">2nd Prize:</span>{' '}
          <span className="font-semibold text-slate-900 dark:text-white">
            {activeLeague.rulesConfig.prizeRunnerUp}
          </span>
        </div>
      </div>

      <div className="space-y-1.5">
        {grandFinalFixture?.status === 'completed' && activeLeague.champion ? (
          <div className="rounded-lg bg-emerald-500/15 border border-emerald-400/50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 text-center">
            Champion: {activeLeague.champion}
            {activeLeague.runnerUp ? ` · Runner-Up: ${activeLeague.runnerUp}` : ''}
          </div>
        ) : !grandFinalFixture ? (
          <p className="text-[10px] text-slate-500 dark:text-slate-400 text-center">
            Showing current Top 4 · Advance stages in Standings or tap Play to start Final.
          </p>
        ) : null}

        <button
          type="button"
          onClick={handlePlayGrandFinal}
          className="w-full h-8 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          {grandFinalFixture?.status === 'completed'
            ? `Replay Grand Final (${activeLeague.grandFinalTarget} pts)`
            : `Play Grand Final (${activeLeague.grandFinalTarget} pts)`}
        </button>
      </div>
    </div>
  );

  const leagueProgressionLabel =
    leagueSize === 16
      ? '16 → 12 → 8 → Final 4 · Mix League'
      : leagueSize === 12
      ? '12 → 8 → Final 4 · Mix League'
      : '8 → Final 4 · Mix League';

  return (
    <div className="space-y-2 sm:space-y-3 w-full min-w-0">
      {/* Compact Unified Header, Mode & Size Switcher + 4-Tab Strip */}
      <section className="rounded-xl glass-panel border border-sky-200/70 dark:border-slate-800/70 shadow-sm p-2 sm:p-3 space-y-1.5 min-w-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-tight truncate">
              {bn ? '1v1v1v1 টুর্নামেন্ট' : '1v1v1v1 Tournament'}
            </h1>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              {section === 'league'
                ? leagueProgressionLabel
                : '4 Players/Table · Top 2 Qualify · No Bye'}
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
            <div className="grid grid-cols-2 gap-0.5 bg-slate-100/90 dark:bg-slate-950/85 p-0.5 rounded-lg border border-sky-200/70 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSection('league')}
                className={`h-6 px-2 rounded-md text-[10px] font-bold transition-colors whitespace-nowrap ${
                  section === 'league'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                Mix League
              </button>
              <button
                type="button"
                onClick={() => setSection('individual_ko')}
                className={`h-6 px-2 rounded-md text-[10px] font-bold transition-colors whitespace-nowrap ${
                  section === 'individual_ko'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                Knockout
              </button>
            </div>

            {section === 'league' ? (
              <div className="grid grid-cols-3 gap-0.5 bg-slate-100/90 dark:bg-slate-950/85 p-0.5 rounded-lg border border-amber-200/80 dark:border-slate-800">
                {([16, 12, 8] as LeagueSize[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => {
                      setLeagueSize(sz);
                      setActiveMatrixStage(1);
                    }}
                    className={`h-6 px-2 rounded-md text-[10px] font-bold transition-colors whitespace-nowrap ${
                      leagueSize === sz
                        ? 'bg-amber-500 text-slate-950 shadow-xs'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                    }`}
                  >
                    {sz}T
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-0.5 bg-slate-100/90 dark:bg-slate-950/85 p-0.5 rounded-lg border border-amber-200/80 dark:border-slate-800">
                {([16, 8] as (16 | 8)[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setIndKoSize(sz)}
                    className={`h-6 px-2 rounded-md text-[10px] font-bold transition-colors whitespace-nowrap ${
                      indKoSize === sz
                        ? 'bg-amber-500 text-slate-950 shadow-xs'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                    }`}
                  >
                    {sz}P
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 1-Row 3-Tab Bar for Mix League (Final sits right after last stage) */}
        {section === 'league' && (
          <div className="grid grid-cols-3 gap-1 pt-1 border-t border-slate-200/60 dark:border-slate-800/70">
            <button
              type="button"
              onClick={() => setLeagueTab('roster')}
              className={`h-6 sm:h-7 px-1 sm:px-2 rounded-md text-[9.5px] sm:text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors truncate whitespace-nowrap ${
                leagueTab === 'roster'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white/60 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              <Users className="w-3 h-3 shrink-0 hidden sm:inline" />
              <span className="truncate">Roster ({activeLeague.totalTeams})</span>
            </button>
            <button
              type="button"
              onClick={() => setLeagueTab('matrix')}
              className={`h-6 sm:h-7 px-1 sm:px-2 rounded-md text-[9.5px] sm:text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors truncate whitespace-nowrap ${
                leagueTab === 'matrix'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white/60 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              <Grid className="w-3 h-3 shrink-0 hidden sm:inline" />
              <span className="truncate">Matrix</span>
            </button>
            <button
              type="button"
              onClick={() => setLeagueTab('standings')}
              className={`h-6 sm:h-7 px-1 sm:px-2 rounded-md text-[9.5px] sm:text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors truncate whitespace-nowrap ${
                leagueTab === 'standings'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white/60 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              <Award className="w-3 h-3 shrink-0 hidden sm:inline" />
              <span className="truncate">Standings</span>
            </button>
          </div>
        )}
      </section>

      {/* SECTION A: ROTATIONAL MIX LEAGUE */}
      {section === 'league' ? (
        <>
          {/* TAB 1: COMPACT 4-GROUP ROSTER (NO PAYMENT) */}
          {leagueTab === 'roster' && (
            <section className="rounded-xl glass-panel border border-sky-200/70 dark:border-slate-800/70 p-2 sm:p-3 space-y-2 min-w-0 overflow-hidden">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  Player Roster ({activeLeague.totalTeams} Players · {activeLeague.totalTeams / 4}/Group)
                </h2>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                  Tap to rename
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
                {groupBuckets.map((g) => (
                  <div
                    key={g.code}
                    className={`rounded-lg border overflow-hidden ${g.pastelClass}`}
                  >
                    <div className={`px-2.5 py-1 flex items-center justify-between text-[10.5px] font-extrabold ${g.headerBg}`}>
                      <span>{g.label}</span>
                      <span>{g.slots.length} Players</span>
                    </div>
                    <div className="p-1.5 grid grid-cols-2 gap-1">
                      {g.slots.map((slot) => (
                        <button
                          key={slot.slotNumber}
                          type="button"
                          onClick={() => setEditingSlot({ slotNumber: slot.slotNumber, name: slot.player1Name })}
                          className="rounded-md border border-white/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/80 hover:border-blue-400 px-1.5 py-1.5 flex items-center justify-between gap-1 text-left min-w-0 transition-colors"
                          title="Edit player name"
                        >
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="w-4 h-4 rounded bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[9px] font-mono font-bold flex items-center justify-center shrink-0">
                              {slot.slotNumber}
                            </span>
                            <span className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                              {slot.player1Name}
                            </span>
                          </div>
                          <Edit3 className="w-3 h-3 text-slate-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* TAB 2: ROTATIONAL MIX MATRIX */}
          {leagueTab === 'matrix' && (
            <section className="rounded-xl glass-panel border border-purple-200/70 dark:border-slate-800/70 p-2 sm:p-3 space-y-2 min-w-0 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                    {isFinalView
                      ? 'Mix Matrix — Grand Final (4 Teams)'
                      : `Mix Matrix — Stage ${activeMatrixStage} (${stageMatrixFixtures.length > 0 ? stageMatrixFixtures.length : getStageTableCount(getStageTeamCount(activeMatrixStage))} Tables)`}
                  </h2>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {isFinalView
                      ? 'Final 4 Championship Battle'
                      : stageMatrixFixtures.length > 0
                      ? 'Tap any table cell to launch on Scoreboard.'
                      : `Top ${getStageTeamCount(activeMatrixStage)} advance from Stage ${activeMatrixStage - 1}.`}
                  </p>
                </div>

                <div className="flex items-center gap-1 flex-wrap">
                  {expectedStages.map((st) => {
                    const unlocked = hasStageFixtures(st);
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setActiveMatrixStage(st)}
                        className={`h-6 px-1.5 sm:px-2 rounded-md text-[9.5px] sm:text-[10px] font-bold inline-flex items-center gap-0.5 whitespace-nowrap ${
                          activeMatrixStage === st
                            ? 'bg-blue-600 text-white'
                            : unlocked
                            ? 'border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200'
                            : 'border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {!unlocked && <Lock className="w-2.5 h-2.5 opacity-75" />}
                        <span>Stage {st} ({getStageTeamCount(st)}T)</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setActiveMatrixStage(finalStageNum)}
                    className={`h-6 px-1.5 sm:px-2 rounded-md text-[9.5px] sm:text-[10px] font-bold inline-flex items-center gap-1 whitespace-nowrap ${
                      isFinalView
                        ? 'bg-amber-500 text-slate-950 shadow-xs'
                        : 'border border-amber-300 dark:border-amber-700/70 bg-amber-50/80 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    <Trophy className="w-2.5 h-2.5" />
                    <span>Final (4T)</span>
                  </button>
                </div>
              </div>

              {isFinalView ? (
                renderGrandFinalPanel()
              ) : stageMatrixFixtures.length === 0 ? (
                <div className="rounded-xl glass-pastel-purple border border-purple-200/80 dark:border-slate-700 p-3 text-center space-y-2">
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                    Stage {activeMatrixStage} — {getStageTeamCount(activeMatrixStage)} Teams ({getStageTableCount(getStageTeamCount(activeMatrixStage))} Tables)
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Stage {activeMatrixStage - 1} থেকে নিচের ৪টি টিম বাদ পড়ে সেরা {getStageTeamCount(activeMatrixStage)} টিম এখানে খেলবে।
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => handleUnlockStage(activeMatrixStage)}
                      className="h-7 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold"
                    >
                      Generate Stage {activeMatrixStage} ({getStageTableCount(getStageTeamCount(activeMatrixStage))} Tables)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveMatrixStage(Math.max(1, activeMatrixStage - 1));
                        setLeagueTab('standings');
                      }}
                      className="h-7 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-[11px] font-bold"
                    >
                      Go to Stage {Math.max(1, activeMatrixStage - 1)} Standings
                    </button>
                  </div>
                </div>
              ) : (
              <div className="w-full min-w-0 overflow-x-auto space-y-2">
                {stageBlocks.map(([blockNum, tables]) => {
                  const blockColor =
                    activeMatrixStage === 1 && leagueSize === 16
                      ? 'bg-slate-900 border-blue-800 text-white'
                      : (activeMatrixStage === 2 && leagueSize === 16) || (activeMatrixStage === 1 && leagueSize === 12)
                      ? 'bg-red-950 border-red-800 text-white'
                      : 'bg-emerald-950 border-emerald-700 text-white';

                  return (
                    <div key={blockNum} className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                        <span>Block {blockNum}</span>
                        <span>4P / Table</span>
                      </div>
                      <div
                        className="grid gap-1.5"
                        style={{ gridTemplateColumns: `repeat(${tables.length}, minmax(72px, 1fr))` }}
                      >
                        {tables.map((fix) => {
                          const isDone = fix.status === 'completed';
                          return (
                            <button
                              key={fix.fixtureId}
                              type="button"
                              onClick={() => onLaunchFixtureInScoreboard(activeLeague, fix)}
                              className={`rounded-lg border p-1.5 text-center transition-transform hover:-translate-y-0.5 ${
                                isDone
                                  ? 'bg-emerald-700 border-emerald-400 text-white'
                                  : blockColor
                              }`}
                              title={`Play Table ${fix.tableNumber}: ${fix.participantNames.join(', ')}`}
                            >
                              <div className="text-[9px] font-mono opacity-75 mb-0.5">
                                T{fix.tableNumber} {isDone ? '✓' : ''}
                              </div>
                              {fix.slotNumbers.map((sNum, i) => {
                                const slot = activeLeague.slots.find((s) => s.slotNumber === sNum);
                                return (
                                  <div
                                    key={i}
                                    className={`text-[10px] font-mono tabular-score leading-tight ${
                                      i === 0 ? 'font-extrabold text-amber-300' : 'text-slate-100'
                                    }`}
                                  >
                                    {sNum}
                                    <span className="block text-[8.5px] font-sans opacity-75 truncate">
                                      {slot?.player1Name || `P${sNum}`}
                                    </span>
                                  </div>
                                );
                              })}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
              )}
            </section>
          )}

          {/* TAB 3: STANDINGS, ELIMINATION & RULES CONFIG */}
          {leagueTab === 'standings' && (
            <section className="rounded-xl glass-panel border border-emerald-200/70 dark:border-slate-800/70 p-2 sm:p-3 space-y-2 min-w-0 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                    {isFinalView
                      ? 'Grand Final (Final 4)'
                      : `Stage ${activeMatrixStage} Standings (${getStageTeamCount(activeMatrixStage)} Teams)`}
                  </h2>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {isFinalView
                      ? 'Top 4 Finalists Championship Match'
                      : getStageTeamCount(activeMatrixStage) <= 8
                      ? `Top 4 advance to Grand Final · Bottom 4 eliminated`
                      : `Top ${getStageTeamCount(activeMatrixStage) - 4} advance to Stage ${activeMatrixStage + 1} · Bottom 4 eliminated`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 max-w-full min-w-0">
                  <div className="flex items-center gap-1 flex-wrap">
                    {expectedStages.map((st) => {
                      const unlocked = hasStageFixtures(st);
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setActiveMatrixStage(st)}
                          className={`h-7 px-2 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 whitespace-nowrap ${
                            activeMatrixStage === st
                              ? 'bg-blue-600 text-white'
                              : unlocked
                              ? 'border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200'
                              : 'border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {!unlocked && <Lock className="w-2.5 h-2.5 opacity-75" />}
                          <span>Stage {st}</span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setActiveMatrixStage(finalStageNum)}
                      className={`h-7 px-2 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 whitespace-nowrap ${
                        isFinalView
                          ? 'bg-amber-500 text-slate-950 shadow-xs'
                          : 'border border-amber-300 dark:border-amber-700/70 bg-amber-50/80 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      <Trophy className="w-3 h-3" />
                      <span>Final</span>
                    </button>
                  </div>

                  {!isFinalView && (
                    <div className="flex items-center gap-1 rounded-lg glass-pastel-sky border border-sky-200 dark:border-slate-700 px-2 h-7 text-[10.5px] max-w-full min-w-0">
                      <Sliders className="w-3 h-3 text-blue-600 shrink-0" />
                      <CompactSelect
                        value={activeLeague.rulesConfig.tfrFormula}
                        onChange={(val) =>
                          onUpdateTournament({
                            ...activeLeague,
                            rulesConfig: {
                              ...activeLeague.rulesConfig,
                              tfrFormula: val as TfrFormulaMode,
                            },
                            updatedAtIso: new Date().toISOString(),
                          })
                        }
                        modalTitle={bn ? 'TFR ফর্মুলা বাছাই' : 'TFR Formula'}
                        ariaLabel="TFR formula"
                        className="bg-transparent font-bold text-slate-900 dark:text-white focus:outline-none min-w-0 max-w-full flex items-center gap-1"
                        options={[
                          { value: 'ranking_avg', label: 'TFR: Ranking Avg', badge: 'AVG' },
                          { value: 'win_plus_diff', label: 'TFR: Wins + Diff', badge: 'W+D' },
                          { value: 'net_penalty_ratio', label: 'TFR: Net Margin', badge: 'NET' },
                        ]}
                      />
                    </div>
                  )}

                  {!isFinalView && stageMatrixFixtures.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({
                          title: `Advance Qualified Teams from Stage ${activeMatrixStage}?`,
                          message:
                            standings.length <= 8
                              ? 'Top 4 teams will advance directly to the Grand Final!'
                              : `Top ${standings.length - 4} teams will advance to Stage ${activeMatrixStage + 1} (Bottom 4 eliminated).`,
                          action: () => {
                            handleAdvanceLeagueStage();
                            setConfirmState(null);
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-bold shrink-0"
                    >
                      Advance
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {isFinalView ? (
                renderGrandFinalPanel()
              ) : stageMatrixFixtures.length === 0 ? (
                <div className="rounded-xl glass-pastel-emerald border border-emerald-200/80 dark:border-slate-700 p-3 text-center space-y-2">
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                    Stage {activeMatrixStage} ({getStageTeamCount(activeMatrixStage)} Teams) এখনো তৈরি হয়নি
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Stage {activeMatrixStage - 1} থেকে Advance করুন অথবা এখনই Stage {activeMatrixStage} তৈরি করুন।
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleUnlockStage(activeMatrixStage)}
                      className="h-7 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                    >
                      Generate Stage {activeMatrixStage}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveMatrixStage(Math.max(1, activeMatrixStage - 1))}
                      className="h-7 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-[11px] font-bold"
                    >
                      Back to Stage {Math.max(1, activeMatrixStage - 1)}
                    </button>
                  </div>
                </div>
              ) : (
              <div className="w-full min-w-0 overflow-x-auto">
                <table className="w-full text-left text-[11px]">
                  <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-1.5 px-1.5">#</th>
                      <th className="py-1.5 px-1.5">Player</th>
                      <th className="py-1.5 px-1.5">Grp</th>
                      <th className="py-1.5 px-1.5 text-right">M</th>
                      <th className="py-1.5 px-1.5 text-right">W</th>
                      <th className="py-1.5 px-1.5 text-right">Pen</th>
                      <th className="py-1.5 px-1.5 text-right">R.Pts</th>
                      <th className="py-1.5 px-1.5 text-right">TFR</th>
                      <th className="py-1.5 px-1.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {standings.map((row) => (
                      <tr key={row.slotNumber} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-1.5 px-1.5 font-mono font-bold tabular-score">{row.rank}</td>
                        <td className="py-1.5 px-1.5 font-bold text-slate-900 dark:text-white whitespace-nowrap">{row.teamName}</td>
                        <td className="py-1.5 px-1.5 font-mono text-[10px]">{row.groupName}</td>
                        <td className="py-1.5 px-1.5 text-right tabular-score">{row.matches}</td>
                        <td className="py-1.5 px-1.5 text-right tabular-score">{row.wins}</td>
                        <td className="py-1.5 px-1.5 text-right tabular-score">{row.totalPoints}</td>
                        <td className="py-1.5 px-1.5 text-right font-bold text-emerald-600 dark:text-emerald-400 tabular-score">
                          {row.rankingPoints.toFixed(1)}
                        </td>
                        <td className="py-1.5 px-1.5 text-right font-mono tabular-score">{row.tfr.toFixed(2)}</td>
                        <td className="py-1.5 px-1.5">
                          <span
                            className={`text-[10px] font-bold ${
                              row.status === 'Qualified'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : row.status === 'Eliminated'
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {row.status === 'Active' ? '—' : row.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              )}
            </section>
          )}

        </>
      ) : (
        /* SECTION B: COMPACT 1v1v1v1 INDIVIDUAL KNOCKOUT */
        <div className="space-y-2 min-w-0">
          <section className="rounded-xl glass-panel border border-sky-200/70 dark:border-slate-800/70 p-2 sm:p-3 space-y-1.5 min-w-0 overflow-hidden">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                Player Roster ({indKoSize}P · Top 2/Table Qualify)
              </h2>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 shrink-0">Tap to edit</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1">
              {activeIndKo.slots.map((s, idx) => {
                const slotTints = [
                  'glass-pastel-sky border-sky-200/80 dark:border-slate-800',
                  'glass-pastel-emerald border-emerald-200/80 dark:border-slate-800',
                  'glass-pastel-amber border-amber-200/80 dark:border-slate-800',
                  'glass-pastel-purple border-purple-200/80 dark:border-slate-800',
                ];
                return (
                  <button
                    key={s.slotNumber}
                    type="button"
                    onClick={() => setEditingSlot({ slotNumber: s.slotNumber, name: s.player1Name })}
                    className={`rounded-md border px-2 py-1 flex items-center justify-between gap-1 text-left transition-colors hover:border-blue-400 min-w-0 ${slotTints[idx % 4]}`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[9.5px] font-mono font-bold text-slate-500 dark:text-slate-400 shrink-0">
                        {String(s.slotNumber).padStart(2, '0')}
                      </span>
                      <span className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                        {s.player1Name}
                      </span>
                    </div>
                    <Edit3 className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-xl glass-panel border border-purple-200/70 dark:border-slate-800/70 p-2 sm:p-3 space-y-1.5 min-w-0 overflow-hidden">
            <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
              Knockout Tables &amp; Progression
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
              {activeIndKo.fixtures.map((fix) => {
                const canPlay = fix.slotNumbers.length === 4 && fix.status !== 'completed';
                return (
                  <div
                    key={fix.fixtureId}
                    className="rounded-lg glass-pastel-sky border border-sky-200/80 dark:border-slate-800 px-2.5 py-1.5 flex items-center justify-between gap-2 min-w-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[9.5px] font-mono text-blue-600 dark:text-blue-400 font-bold truncate">
                        {fix.roundName} · {fix.status.toUpperCase()}
                      </div>
                      <div className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                        {fix.participantNames.join(' · ')}
                      </div>
                      {fix.winnerLabel && (
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold truncate">
                          Qualified: {fix.winnerLabel}
                        </div>
                      )}
                    </div>

                    {canPlay ? (
                      <button
                        type="button"
                        onClick={() => onLaunchFixtureInScoreboard(activeIndKo, fix)}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[10.5px] font-bold shrink-0"
                      >
                        <Play className="w-3 h-3" />
                        Play
                      </button>
                    ) : fix.status === 'completed' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <span className="text-[10px] text-slate-400 shrink-0">Pending</span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Compact Edit Player Slot Name Modal */}
      {editingSlot && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveSlotName(section === 'league' ? activeLeague : activeIndKo);
            }}
            className="w-full max-w-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5 shadow-xl"
          >
            <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
              Edit Slot #{editingSlot.slotNumber} Name
            </h3>
            <input
              type="text"
              autoFocus
              value={editingSlot.name}
              onChange={(e) => setEditingSlot({ ...editingSlot, name: e.target.value })}
              className="w-full h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 text-xs font-semibold text-slate-900 dark:text-white"
            />
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="h-7 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-7 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmState !== null}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        onConfirm={() => confirmState?.action()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
};

