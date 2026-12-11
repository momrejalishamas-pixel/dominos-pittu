import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Award,
  Check,
  ChevronDown,
  CloudAlert,
  Download,
  Edit3,
  History,
  Loader2,
  MoreVertical,
  RotateCcw,
  Share2,
  ShieldAlert,
  Sparkles,
  Trophy,
  Undo2,
  X,
} from 'lucide-react';
import {
  buildRoundTileAssignments,
  calculateTilesPoints,
  createEmptyDraftCells,
  deriveRoundFinalStatus,
  evaluateMatchState,
  findClaimedTilesForOtherSlots,
  findDuplicateTilesInDraft,
  formatDuplicateTileAlert,
  generateMatchCsv,
  getActiveRoundEndingState,
  isTeamCategory,
  resolveHoldRound,
  resolveMitRound,
  validateRoundSubmission,
} from '../../engine/scoringEngine';
import { t } from '../../i18n/translations';
import {
  AuditLogEntry,
  Language,
  MatchCategory,
  MatchRecord,
  MatchRound,
  RoundCell,
  TournamentFixture,
  TournamentRecord,
  UserSettings,
} from '../../types/domino';
import { CompactSelect } from '../common/CompactSelect';
import { ConfirmModal } from '../common/ConfirmModal';
import { DominoTilePickerModal } from './DominoTilePickerModal';
import { WinCelebrationModal } from './WinCelebrationModal';

interface MatchScoreboardProps {
  language: Language;
  isAdmin: boolean;
  actorUid: string;
  actorName: string;
  match: MatchRecord;
  tournaments: TournamentRecord[];
  auditLogs?: AuditLogEntry[];
  settings: UserSettings;
  saveStatus?: 'idle' | 'saving' | 'saved' | 'error';
  onNotify?: (msg: string) => void;
  onUpdateMatch: (updated: MatchRecord, actionLabel?: string) => void;
  onNewMatch: (category?: MatchCategory) => void;
  onSelectTournamentFixture: (tournament: TournamentRecord, fixture: TournamentFixture) => void;
  onShareLive: (match: MatchRecord) => void;
  onSoundTileTap: () => void;
  onSoundRoundCommit: () => void;
  onSoundMit: () => void;
  onSoundVictory: () => void;
}

const PLAYER_THEMES = [
  {
    name: 'Sky Blue',
    colBorder: 'border-sky-400 dark:border-sky-500',
    headerTint:
      'bg-sky-100/95 dark:bg-sky-950/80 text-sky-900 dark:text-sky-100 border-b border-sky-200 dark:border-sky-800',
    totalTint:
      'bg-sky-50/95 dark:bg-sky-950/45 border-t border-sky-200 dark:border-sky-800/80',
    rankTint:
      'bg-white dark:bg-slate-950/85 border-t border-sky-100 dark:border-sky-900/60',
    btnPrimary: 'bg-[#0284c7] hover:bg-[#0369a1] text-white',
    startIdle:
      'border-sky-400 text-sky-700 dark:text-sky-300 bg-white/95 dark:bg-slate-900/85 hover:bg-sky-50',
    rankText: 'text-sky-700 dark:text-sky-300',
    dot: 'bg-sky-500',
  },
  {
    name: 'Emerald Green',
    colBorder: 'border-emerald-400 dark:border-emerald-500',
    headerTint:
      'bg-emerald-100/95 dark:bg-emerald-950/80 text-emerald-900 dark:text-emerald-100 border-b border-emerald-200 dark:border-emerald-800',
    totalTint:
      'bg-emerald-50/95 dark:bg-emerald-950/45 border-t border-emerald-200 dark:border-emerald-800/80',
    rankTint:
      'bg-white dark:bg-slate-950/85 border-t border-emerald-100 dark:border-emerald-900/60',
    btnPrimary: 'bg-[#059669] hover:bg-[#047857] text-white',
    startIdle:
      'border-emerald-400 text-emerald-700 dark:text-emerald-300 bg-white/95 dark:bg-slate-900/85 hover:bg-emerald-50',
    rankText: 'text-emerald-700 dark:text-emerald-300',
    dot: 'bg-emerald-500',
  },
  {
    name: 'Metallic Gold',
    colBorder: 'border-yellow-500 dark:border-yellow-500',
    headerTint:
      'bg-yellow-100/95 dark:bg-yellow-950/75 text-yellow-950 dark:text-yellow-100 border-b border-yellow-300 dark:border-yellow-700',
    totalTint:
      'bg-yellow-50/95 dark:bg-yellow-950/40 border-t border-yellow-200 dark:border-yellow-800/80',
    rankTint:
      'bg-white dark:bg-slate-950/85 border-t border-yellow-100 dark:border-yellow-900/60',
    btnPrimary:
      'bg-gradient-to-r from-yellow-300 via-amber-400 to-yellow-500 hover:from-yellow-400 hover:to-amber-500 text-slate-950',
    startIdle:
      'border-yellow-500 text-yellow-800 dark:text-yellow-300 bg-white/95 dark:bg-slate-900/85 hover:bg-yellow-50',
    rankText: 'text-yellow-800 dark:text-yellow-300',
    dot: 'bg-yellow-500',
  },
  {
    name: 'Purple Violet',
    colBorder: 'border-purple-400 dark:border-purple-500',
    headerTint:
      'bg-purple-100/95 dark:bg-purple-950/80 text-purple-900 dark:text-purple-100 border-b border-purple-200 dark:border-purple-800',
    totalTint:
      'bg-purple-50/95 dark:bg-purple-950/45 border-t border-purple-200 dark:border-purple-800/80',
    rankTint:
      'bg-white dark:bg-slate-950/85 border-t border-purple-100 dark:border-purple-900/60',
    btnPrimary: 'bg-[#7c3aed] hover:bg-[#6d28d9] text-white',
    startIdle:
      'border-purple-400 text-purple-700 dark:text-purple-300 bg-white/95 dark:bg-slate-900/85 hover:bg-purple-50',
    rankText: 'text-purple-700 dark:text-purple-300',
    dot: 'bg-purple-500',
  },
] as const;

export const MatchScoreboard: React.FC<MatchScoreboardProps> = ({
  language,
  isAdmin,
  actorUid,
  actorName,
  match,
  tournaments,
  auditLogs = [],
  settings,
  saveStatus = 'saved',
  onNotify,
  onUpdateMatch,
  onNewMatch,
  onSelectTournamentFixture,
  onShareLive,
  onSoundTileTap,
  onSoundRoundCommit,
  onSoundMit,
  onSoundVictory,
}) => {
  const dict = t(language);
  const bn = language === 'bn';

  const [tilePickerSlot, setTilePickerSlot] = useState<0 | 1 | 2 | 3 | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const [showWinModal, setShowWinModal] = useState(false);
  const lastCelebratedMatchIdRef = useRef<string | null>(null);
  const [showTieBreakerPopup, setShowTieBreakerPopup] = useState(false);
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [editingCell, setEditingCell] = useState<{
    roundIndex: number;
    slotIndex: 0 | 1 | 2 | 3;
    value: string;
    reason: string;
  } | null>(null);
  const [pendingCategoryChange, setPendingCategoryChange] = useState<MatchCategory | null>(null);
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);
  const [schedulePickerOpen, setSchedulePickerOpen] = useState(false);
  const [customTargetInput, setCustomTargetInput] = useState(String(match.targetPoints));

  const latestMatchRef = useRef(match);
  latestMatchRef.current = match;
  const isCommittingRef = useRef(false);

  const showRoundWarning = (msg: string) => {
    onNotify?.(msg);
  };

  const isTeam = isTeamCategory(match.matchType);
  const isCompleted = match.currentStatus === 'completed';
  const awaitingNextStart = !isCompleted && Boolean(match.awaitingNextStart);
  const isTournamentLinked = Boolean(match.tournamentId && match.fixtureId);
  const hasScoredRound =
    match.rounds.some((r) => r.roundEvent !== 'void' && r.roundEvent !== 'four_doubles') &&
    match.players.some((p) => p.totalPoints > 0);

  const isDraftCellReady = (cell: RoundCell): boolean =>
    cell.eventType === 'mit' ||
    cell.eventType === 'hold' ||
    cell.selectedTiles.length > 0 ||
    cell.points > 0 ||
    Boolean(cell.isEntered);

  const areAllDraftCellsReady = (cells: [RoundCell, RoundCell, RoundCell, RoundCell]): boolean =>
    cells.every(isDraftCellReady);

  const lastRound = match.rounds.length > 0 ? match.rounds[match.rounds.length - 1] : null;
  const suggestedNextStarter: 0 | 1 | 2 | 3 = lastRound
    ? settings.clockwiseStarterRotation
      ? (((lastRound.starterIndex + 1) % 4) as 0 | 1 | 2 | 3)
      : lastRound.starterIndex
    : match.currentStarterIndex;

  const displayRoundNumber = isCompleted
    ? match.rounds.length
    : awaitingNextStart
    ? Math.max(1, match.rounds.length)
    : match.rounds.length + 1;

  useEffect(() => {
    setCustomTargetInput(String(match.targetPoints));
  }, [match.matchId, match.targetPoints]);

  useEffect(() => {
    if (!isCompleted && match.isTieBreakerActive && awaitingNextStart) {
      setShowTieBreakerPopup(true);
    } else if (isCompleted || !match.isTieBreakerActive) {
      setShowTieBreakerPopup(false);
    }
  }, [match.matchId, match.isTieBreakerActive, isCompleted, awaitingNextStart]);

  useEffect(() => {
    if (isCompleted && match.finalResults) {
      if (lastCelebratedMatchIdRef.current !== match.matchId) {
        lastCelebratedMatchIdRef.current = match.matchId;
        setShowWinModal(true);
      }
    } else if (!isCompleted && lastCelebratedMatchIdRef.current === match.matchId) {
      lastCelebratedMatchIdRef.current = null;
      setShowWinModal(false);
    }
  }, [match.matchId, isCompleted, match.finalResults]);

  useEffect(() => {
    if (!moreMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [moreMenuOpen]);

  const categoryFixtures = useMemo(() => {
    const matchingTournaments = tournaments.filter((trn) => {
      if (match.matchType === 'team_knockout') return trn.tournamentType.startsWith('team_knockout');
      if (match.matchType === 'rotational_league') return trn.tournamentType.startsWith('rotational_league');
      if (match.matchType === 'individual_knockout') return trn.tournamentType.startsWith('individual_knockout');
      return false;
    });

    const list: { tournament: TournamentRecord; fixture: TournamentFixture; label: string }[] = [];
    for (const trn of matchingTournaments) {
      for (const fix of trn.fixtures) {
        if (fix.slotNumbers.length >= 2) {
          list.push({
            tournament: trn,
            fixture: fix,
            label: `${trn.tournamentName} → ${fix.roundName} → M${String(fix.matchNumber).padStart(2, '0')} (${fix.participantNames.join(' vs ')})`,
          });
        }
      }
    }
    return list;
  }, [tournaments, match.matchType]);

  const groupedCategoryFixtures = useMemo(() => {
    const map = new Map<string, { tournament: TournamentRecord; fixtures: TournamentFixture[] }>();
    for (const item of categoryFixtures) {
      let group = map.get(item.tournament.tournamentId);
      if (!group) {
        group = { tournament: item.tournament, fixtures: [] };
        map.set(item.tournament.tournamentId, group);
      }
      group.fixtures.push(item.fixture);
    }
    return Array.from(map.values());
  }, [categoryFixtures]);

  const categoryChoices: {
    value: MatchCategory;
    label: string;
    subtitle: string;
  }[] = useMemo(
    () => [
      {
        value: 'individual',
        label: dict.categories.individual,
        subtitle: bn ? '৪ জন খেলোয়াড় · নরমাল ম্যাচ' : '4 Players · Normal Match',
      },
      {
        value: 'rotational_league',
        label: dict.categories.rotational_league,
        subtitle: bn ? '১৬/১২/৮ জন · রোটেশনাল লিগ' : '16 / 12 / 8 Players · League',
      },
      {
        value: 'individual_knockout',
        label: dict.categories.individual_knockout,
        subtitle: bn ? '১৬/৮ জন · নকআউট' : '16 / 8 Players · Knockout',
      },
      {
        value: 'team_friendly',
        label: dict.categories.team_friendly,
        subtitle: bn ? 'টিম A (P1+P3) বনাম টিম B (P2+P4)' : 'Team A (P1+P3) vs Team B (P2+P4)',
      },
      {
        value: 'team_knockout',
        label: dict.categories.team_knockout,
        subtitle: bn ? '১৬/৮ টিম · নকআউট টুর্নামেন্ট' : '16 / 8 Teams · Knockout',
      },
    ],
    [bn, dict.categories]
  );

  const teamATotal =
    match.players[0].totalPoints +
    match.players[2].totalPoints +
    (!isCompleted
      ? (match.draftCells[0].eventType !== 'mit' ? match.draftCells[0].points : 0) +
        (match.draftCells[2].eventType !== 'mit' ? match.draftCells[2].points : 0)
      : 0);
  const teamBTotal =
    match.players[1].totalPoints +
    match.players[3].totalPoints +
    (!isCompleted
      ? (match.draftCells[1].eventType !== 'mit' ? match.draftCells[1].points : 0) +
        (match.draftCells[3].eventType !== 'mit' ? match.draftCells[3].points : 0)
      : 0);

  const commitRound = (
    cells: [RoundCell, RoundCell, RoundCell, RoundCell],
    roundEvent: MatchRound['roundEvent'],
    blockerIndex: 0 | 1 | 2 | 3 | null = null,
    mitPlayerIndex: 0 | 1 | 2 | 3 | null = null,
    baseMatch: MatchRecord = latestMatchRef.current
  ) => {
    if ((baseMatch.currentStatus === 'completed' && !isAdmin) || isCommittingRef.current) return;

    const validation = validateRoundSubmission(cells, roundEvent, baseMatch.players, language, {
      holdThreshold: baseMatch.holdThreshold,
    });
    if (!validation.ok) {
      showRoundWarning(validation.reason);
      return;
    }

    isCommittingRef.current = true;
    queueMicrotask(() => {
      isCommittingRef.current = false;
    });

    const newRound: MatchRound = {
      roundNumber: baseMatch.rounds.length + 1,
      starterIndex: baseMatch.currentStarterIndex,
      blockerIndex,
      mitPlayerIndex,
      roundEvent,
      finalStatus: deriveRoundFinalStatus(roundEvent),
      tileAssignments: buildRoundTileAssignments(cells, baseMatch.players),
      isTieBreaker: baseMatch.isTieBreakerActive,
      cells,
      timestamp: new Date().toISOString(),
    };

    const draftReset = createEmptyDraftCells();

    const candidate: MatchRecord = {
      ...baseMatch,
      rounds: [...baseMatch.rounds, newRound],
      draftCells: draftReset,
      currentStarterIndex: baseMatch.currentStarterIndex,
      awaitingNextStart: true,
      currentStatus: 'live',
      updatedAtIso: new Date().toISOString(),
    };

    const evaluated = evaluateMatchState(candidate);
    const finalized: MatchRecord = {
      ...candidate,
      players: evaluated.players,
      isTieBreakerActive: evaluated.isTieBreakerActive,
      currentStatus: evaluated.isCompleted ? 'completed' : 'live',
      awaitingNextStart: !evaluated.isCompleted,
      finalResults: evaluated.finalResults,
      endTime: evaluated.isCompleted ? new Date().toISOString() : undefined,
    };

    latestMatchRef.current = finalized;

    if (evaluated.isCompleted) {
      onSoundVictory();
      setShowTieBreakerPopup(false);
      setShowWinModal(true);
    } else {
      if (evaluated.isTieBreakerActive) {
        setShowTieBreakerPopup(true);
      }
      if (roundEvent === 'mit' || roundEvent === 'hold') {
        onSoundMit();
      } else {
        onSoundRoundCommit();
      }
    }

    onUpdateMatch(finalized, `Round #${newRound.roundNumber} (${roundEvent.toUpperCase()})`);
  };

  const handleStartTieBreakerRound = () => {
    if (isCompleted) return;
    const current = latestMatchRef.current;
    const nextMatch: MatchRecord = {
      ...current,
      currentStarterIndex: suggestedNextStarter,
      awaitingNextStart: false,
      draftCells: createEmptyDraftCells(),
      updatedAtIso: new Date().toISOString(),
    };
    latestMatchRef.current = nextMatch;
    setShowTieBreakerPopup(false);
    onSoundTileTap();
    onUpdateMatch(nextMatch);
  };

  const commitCompleteDraftRound = (
    draftCells: [RoundCell, RoundCell, RoundCell, RoundCell],
    baseMatch: MatchRecord = latestMatchRef.current
  ) => {
    const mitIdx = draftCells.findIndex((c) => c.eventType === 'mit');
    const holdIdx = draftCells.findIndex((c) => c.eventType === 'hold');
    const mitPlayerIndex = mitIdx >= 0 ? (mitIdx as 0 | 1 | 2 | 3) : null;
    const blockerIndex = holdIdx >= 0 ? (holdIdx as 0 | 1 | 2 | 3) : null;
    const roundEvent: MatchRound['roundEvent'] =
      mitPlayerIndex !== null ? 'mit' : blockerIndex !== null ? 'hold' : 'normal';

    const check = validateRoundSubmission(draftCells, roundEvent, baseMatch.players, language, {
      holdThreshold: baseMatch.holdThreshold,
    });
    if (!check.ok) {
      showRoundWarning(check.reason);
      return;
    }

    const cells = draftCells.map((c, idx) => ({
      points: mitPlayerIndex === idx ? 0 : c.points,
      selectedTiles: mitPlayerIndex === idx ? [] : c.selectedTiles,
      eventType: (
        mitPlayerIndex === idx
          ? 'mit'
          : blockerIndex === idx
          ? 'hold'
          : 'normal'
      ) as RoundCell['eventType'],
      isStarter: idx === baseMatch.currentStarterIndex,
      isBlocker: blockerIndex === idx,
    })) as [RoundCell, RoundCell, RoundCell, RoundCell];
    commitRound(cells, roundEvent, blockerIndex, mitPlayerIndex, baseMatch);
  };

  const handleStartButtonClick = (slot: 0 | 1 | 2 | 3) => {
    if (isCompleted) return;
    const current = latestMatchRef.current;

    if (current.awaitingNextStart) {
      const nextMatch: MatchRecord = {
        ...current,
        currentStarterIndex: slot,
        awaitingNextStart: false,
        draftCells: createEmptyDraftCells(),
        updatedAtIso: new Date().toISOString(),
      };
      latestMatchRef.current = nextMatch;
      setShowTieBreakerPopup(false);
      onSoundTileTap();
      onUpdateMatch(nextMatch);
      return;
    }

    // If all 4 draft cells were manually typed and Start was tapped before blur settled, complete the round cleanly first
    if (areAllDraftCellsReady(current.draftCells)) {
      commitCompleteDraftRound(current.draftCells, current);
      return;
    }

    const anyEntered = current.draftCells.some(isDraftCellReady);
    if (anyEntered) {
      showRoundWarning(
        bn
          ? '৪ জন প্লেয়ারের পয়েন্ট এন্ট্রি সম্পূর্ণ না হওয়া পর্যন্ত পরবর্তী রাউন্ড শুরু করা যাবে না।'
          : 'Complete all 4 players\' point entries before starting the next round.'
      );
      return;
    }

    // Before any entry in the active round, allow choosing/adjusting the starter without creating a duplicate round
    if (current.currentStarterIndex !== slot) {
      const updated: MatchRecord = {
        ...current,
        currentStarterIndex: slot,
        updatedAtIso: new Date().toISOString(),
      };
      latestMatchRef.current = updated;
      onUpdateMatch(updated);
    }
  };

  const handleUndoLastRound = () => {
    if (match.rounds.length === 0) return;
    if (isCompleted && !isAdmin) return;
    const prevRounds = match.rounds.slice(0, -1);
    const removed = match.rounds[match.rounds.length - 1];
    const candidate: MatchRecord = {
      ...match,
      rounds: prevRounds,
      draftCells: createEmptyDraftCells(),
      currentStarterIndex: removed.starterIndex,
      awaitingNextStart: false,
      currentStatus: prevRounds.length === 0 ? 'ready' : 'live',
      finalResults: undefined,
      endTime: undefined,
      updatedAtIso: new Date().toISOString(),
    };
    const evaluated = evaluateMatchState(candidate);
    const restored: MatchRecord = {
      ...candidate,
      players: evaluated.players,
      isTieBreakerActive: evaluated.isTieBreakerActive,
    };
    latestMatchRef.current = restored;
    onUpdateMatch(restored, `Undo Round #${removed.roundNumber}`);
  };

  const handleApplyTilePicker = (
    slot: 0 | 1 | 2 | 3,
    selectedTiles: string[],
    points: number
  ) => {
    const current = latestMatchRef.current;
    const duplicate = findDuplicateTilesInDraft(
      current.draftCells,
      current.players,
      slot,
      selectedTiles
    );
    if (duplicate) {
      showRoundWarning(formatDuplicateTileAlert(duplicate, language));
      return;
    }

    const isEntered = selectedTiles.length > 0 || points > 0;
    if (isEntered) {
      const { mitSlot, holdSlot } = getActiveRoundEndingState(current.draftCells);
      const otherReadyCount = [0, 1, 2, 3].filter(
        (i) => i !== slot && isDraftCellReady(current.draftCells[i])
      ).length;
      if (mitSlot === null && holdSlot === null && otherReadyCount === 3) {
        showRoundWarning(
          bn
            ? `সতর্কবার্তা! MIT বা HOLD ছাড়া ৪ জন প্লেয়ারের একসঙ্গে পয়েন্ট এন্ট্রি করা যাবে না। অন্তত ১ জনকে MIT করতে হবে অথবা ≤ ${current.holdThreshold} পয়েন্ট হাতে রেখে HOLD করতে হবে।`
            : `Warning! All 4 players cannot enter points without MIT or HOLD. One player must achieve MIT or declare HOLD (≤ ${current.holdThreshold} pts).`
        );
        return;
      }
    }

    const updatedDraft = [...current.draftCells] as [RoundCell, RoundCell, RoundCell, RoundCell];
    updatedDraft[slot] = {
      ...updatedDraft[slot],
      selectedTiles,
      points,
      eventType: 'normal',
      isBlocker: false,
      isEntered,
    };
    setTilePickerSlot(null);

    if (areAllDraftCellsReady(updatedDraft)) {
      commitCompleteDraftRound(updatedDraft, current);
      return;
    }

    const updatedMatch: MatchRecord = {
      ...current,
      draftCells: updatedDraft,
      awaitingNextStart: false,
      updatedAtIso: new Date().toISOString(),
    };
    latestMatchRef.current = updatedMatch;
    onUpdateMatch(updatedMatch);
  };

  const handleTriggerFourDoublesVoid = (slot: 0 | 1 | 2 | 3, selectedTiles: string[]) => {
    const current = latestMatchRef.current;
    const duplicate = findDuplicateTilesInDraft(
      current.draftCells,
      current.players,
      slot,
      selectedTiles
    );
    if (duplicate) {
      showRoundWarning(formatDuplicateTileAlert(duplicate, language));
      return;
    }

    const voidCells = current.draftCells.map((c, idx) => ({
      points: 0,
      selectedTiles: idx === slot ? selectedTiles : c.selectedTiles,
      eventType: 'four_doubles' as const,
      isStarter: idx === current.currentStarterIndex,
      isBlocker: idx === slot,
    })) as [RoundCell, RoundCell, RoundCell, RoundCell];
    setTilePickerSlot(null);
    commitRound(voidCells, 'four_doubles', slot, null, current);
  };

  const handleDirectMit = (slot: 0 | 1 | 2 | 3) => {
    const current = latestMatchRef.current;
    const { mitSlot, holdSlot } = getActiveRoundEndingState(current.draftCells);

    if (holdSlot !== null) {
      const holderName = current.players[holdSlot]?.playerName || `Player ${holdSlot + 1}`;
      showRoundWarning(
        bn
          ? `সতর্কবার্তা! এই রাউন্ডে ইতিমধ্যে ${holderName} HOLD করেছেন। একই রাউন্ডে MIT এবং HOLD একসঙ্গে হতে পারবে না।`
          : `Warning! ${holderName} already declared HOLD in this round. MIT and HOLD cannot occur together.`
      );
      return;
    }

    if (mitSlot !== null && mitSlot !== slot) {
      const mitName = current.players[mitSlot]?.playerName || `Player ${mitSlot + 1}`;
      showRoundWarning(
        bn
          ? `সতর্কবার্তা! এই রাউন্ডে ইতিমধ্যে ${mitName} MIT করেছেন। একই রাউন্ডে দ্বিতীয়বার MIT করা যাবে না।`
          : `Warning! ${mitName} already declared MIT in this round.`
      );
      return;
    }

    setTilePickerSlot(null);

    const updatedDraft = current.draftCells.map((c, idx) => {
      if (idx === slot) {
        return {
          points: 0,
          selectedTiles: [],
          eventType: 'mit' as const,
          isStarter: idx === current.currentStarterIndex,
          isBlocker: false,
          isEntered: true,
        };
      }
      return c;
    }) as [RoundCell, RoundCell, RoundCell, RoundCell];

    const pendingOpponents = updatedDraft.some(
      (c, idx) => idx !== slot && !isDraftCellReady(c)
    );

    if (pendingOpponents) {
      // Keep user in the CURRENT round row so remaining players can enter their hand points (HOLD stays locked)
      onSoundMit();
      const updatedMatch: MatchRecord = {
        ...current,
        draftCells: updatedDraft,
        awaitingNextStart: false,
        updatedAtIso: new Date().toISOString(),
      };
      latestMatchRef.current = updatedMatch;
      onUpdateMatch(updatedMatch);
      return;
    }

    const mitCells = resolveMitRound(updatedDraft, slot, current.currentStarterIndex);
    commitRound(mitCells, 'mit', null, slot, current);
  };

  const handleHoldFromTilePicker = (
    blockerSlot: 0 | 1 | 2 | 3,
    selectedTiles: string[],
    points: number
  ) => {
    const current = latestMatchRef.current;
    const { mitSlot, holdSlot } = getActiveRoundEndingState(current.draftCells);

    if (mitSlot !== null) {
      const mitName = current.players[mitSlot]?.playerName || `Player ${mitSlot + 1}`;
      showRoundWarning(
        bn
          ? `সতর্কবার্তা! এই রাউন্ডে ইতিমধ্যে ${mitName} MIT করেছেন। একই রাউন্ডে HOLD কার্যকর করা যাবে না।`
          : `Warning! ${mitName} already achieved MIT in this round. HOLD cannot be used in the same round.`
      );
      return;
    }

    if (holdSlot !== null && holdSlot !== blockerSlot) {
      const holderName = current.players[holdSlot]?.playerName || `Player ${holdSlot + 1}`;
      showRoundWarning(
        bn
          ? `সতর্কবার্তা! এই রাউন্ডে ইতিমধ্যে ${holderName} HOLD করেছেন। একই রাউন্ডে দ্বিতীয়বার HOLD করা যাবে না।`
          : `Warning! ${holderName} already declared HOLD in this round.`
      );
      return;
    }

    const duplicate = findDuplicateTilesInDraft(
      current.draftCells,
      current.players,
      blockerSlot,
      selectedTiles
    );
    if (duplicate) {
      showRoundWarning(formatDuplicateTileAlert(duplicate, language));
      return;
    }

    setTilePickerSlot(null);

    const draftWithBlocker = current.draftCells.map((cell, idx) => {
      if (idx === blockerSlot) {
        return {
          points,
          selectedTiles,
          eventType: 'hold' as const,
          isStarter: idx === current.currentStarterIndex,
          isBlocker: true,
          isEntered: true,
        };
      }
      return cell;
    }) as [RoundCell, RoundCell, RoundCell, RoundCell];

    // Exceeding holdThreshold triggers official VOID ROUND (0 pts for all players)
    if (points > current.holdThreshold) {
      const resolvedVoid = resolveHoldRound(
        draftWithBlocker,
        blockerSlot,
        current.currentStarterIndex,
        current.holdThreshold
      );
      onNotify?.(
        bn
          ? `Hold (${points} > ${current.holdThreshold}) → রাউন্ড VOID (০ পয়েন্ট)`
          : `Hold (${points} > ${current.holdThreshold}) → Round VOID (0 pts)`
      );
      commitRound(resolvedVoid.cells, 'void', blockerSlot, null, current);
      return;
    }

    const pendingOpponents = draftWithBlocker.some(
      (c, idx) => idx !== blockerSlot && !isDraftCellReady(c)
    );

    if (pendingOpponents) {
      // Save Hold Bajimat in the CURRENT round row so remaining players enter their hand points (MIT stays locked)
      onSoundMit();
      const updatedMatch: MatchRecord = {
        ...current,
        draftCells: draftWithBlocker,
        awaitingNextStart: false,
        updatedAtIso: new Date().toISOString(),
      };
      latestMatchRef.current = updatedMatch;
      onUpdateMatch(updatedMatch);
      return;
    }

    const resolvedHold = resolveHoldRound(
      draftWithBlocker,
      blockerSlot,
      current.currentStarterIndex,
      current.holdThreshold
    );
    commitRound(resolvedHold.cells, resolvedHold.roundEvent, blockerSlot, null, current);
  };

  const handleDirectDraftPointChange = (slot: 0 | 1 | 2 | 3, rawVal: string) => {
    const current = latestMatchRef.current;
    const trimmed = rawVal.trim();
    const isCleared = trimmed === '';
    if (!isCleared) {
      const { mitSlot, holdSlot } = getActiveRoundEndingState(current.draftCells);
      const otherReadyCount = [0, 1, 2, 3].filter(
        (i) => i !== slot && isDraftCellReady(current.draftCells[i])
      ).length;
      if (mitSlot === null && holdSlot === null && otherReadyCount === 3) {
        showRoundWarning(
          bn
            ? `সতর্কবার্তা! MIT বা HOLD ছাড়া ৪ জন প্লেয়ারের একসঙ্গে পয়েন্ট এন্ট্রি করা যাবে না। অন্তত ১ জনকে MIT অথবা ≤ ${current.holdThreshold} পয়েন্টে HOLD করতে হবে।`
            : `Warning! All 4 players cannot enter points without MIT or HOLD. One player must achieve MIT or declare HOLD (≤ ${current.holdThreshold} pts).`
        );
        return;
      }
    }
    const parsed = isCleared ? 0 : Math.max(0, Math.min(168, parseInt(trimmed, 10) || 0));
    const updatedDraft = [...current.draftCells] as [RoundCell, RoundCell, RoundCell, RoundCell];
    const existingTiles = updatedDraft[slot].selectedTiles || [];
    const tilesStillMatch = !isCleared && existingTiles.length > 0 && calculateTilesPoints(existingTiles) === parsed;
    updatedDraft[slot] = {
      ...updatedDraft[slot],
      points: parsed,
      selectedTiles: tilesStillMatch ? existingTiles : [],
      eventType: 'normal',
      isBlocker: false,
      isEntered: !isCleared,
    };
    const updatedMatch: MatchRecord = {
      ...current,
      draftCells: updatedDraft,
      awaitingNextStart: false,
      updatedAtIso: new Date().toISOString(),
    };
    latestMatchRef.current = updatedMatch;
    onUpdateMatch(updatedMatch);
  };

  const handleDirectDraftPointBlur = () => {
    const current = latestMatchRef.current;
    if (!current.awaitingNextStart && current.currentStatus !== 'completed' && areAllDraftCellsReady(current.draftCells)) {
      commitCompleteDraftRound(current.draftCells, current);
    }
  };

  const handleSaveEditedCell = () => {
    if (!editingCell) return;
    const newPts = Math.max(0, Math.min(168, parseInt(editingCell.value || '0', 10) || 0));
    const round = match.rounds[editingCell.roundIndex];
    if (!round) return;
    const oldPts = round.cells[editingCell.slotIndex].points;

    const updatedRounds = match.rounds.map((r, rIdx) => {
      if (rIdx !== editingCell.roundIndex) return r;
      const updatedCells = r.cells.map((c, cIdx) =>
        cIdx === editingCell.slotIndex ? { ...c, points: newPts, eventType: 'correction' as const } : c
      ) as [RoundCell, RoundCell, RoundCell, RoundCell];
      return { ...r, cells: updatedCells };
    });

    const audit = {
      auditId: `corr_${Date.now().toString(36)}`,
      timestamp: new Date().toISOString(),
      actorUid,
      actorName,
      roundNumber: round.roundNumber,
      playerSlot: editingCell.slotIndex,
      playerName: match.players[editingCell.slotIndex].playerName,
      oldPoints: oldPts,
      newPoints: newPts,
      reason: editingCell.reason.trim() || 'Score correction',
    };

    const candidate: MatchRecord = {
      ...match,
      rounds: updatedRounds,
      corrections: [audit, ...(match.corrections || [])],
      updatedAtIso: new Date().toISOString(),
    };
    const evaluated = evaluateMatchState(candidate);
    onUpdateMatch(
      {
        ...candidate,
        players: evaluated.players,
        isTieBreakerActive: evaluated.isTieBreakerActive,
        currentStatus: evaluated.isCompleted ? 'completed' : 'live',
        finalResults: evaluated.finalResults,
      },
      `Corrected R${round.roundNumber} ${audit.playerName}: ${oldPts} -> ${newPts}`
    );
    if (!isCompleted && evaluated.isCompleted) {
      setShowWinModal(true);
      onSoundVictory();
    }
    setEditingCell(null);
  };

  const handleExportCsv = () => {
    const csv = generateMatchCsv(match);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dominos_pittu_${match.matchId}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCategoryDropdown = (nextCat: MatchCategory) => {
    if (match.rounds.length > 0) {
      setPendingCategoryChange(nextCat);
    } else {
      onNewMatch(nextCat);
    }
  };

  const handleTargetChange = (val: number) => {
    if (!match.isGrandFinale) return;
    const safeTarget = Math.max(25, Math.min(500, val));
    const candidate = { ...match, targetPoints: safeTarget, updatedAtIso: new Date().toISOString() };
    const evaluated = evaluateMatchState(candidate);
    onUpdateMatch({
      ...candidate,
      players: evaluated.players,
      isTieBreakerActive: evaluated.isTieBreakerActive,
      currentStatus: evaluated.isCompleted ? 'completed' : candidate.currentStatus,
      finalResults: evaluated.finalResults,
    });
  };

  const renderMetadataSidebarFields = () => (
    <div className="space-y-1 sm:space-y-1.5 min-w-0 max-w-full">
      <div className="min-w-0">
        <label className="block text-[7px] sm:text-[9px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-0.5 px-1 leading-none">
          DATE
        </label>
        <div className="relative w-full min-w-0 max-w-full rounded-full border border-emerald-400/80 dark:border-emerald-700 bg-emerald-50/60 dark:bg-slate-950/75 px-1 sm:px-2 py-0.5 sm:py-1 text-[8.5px] sm:text-[11px] font-mono font-bold text-center text-slate-900 dark:text-white truncate">
          <span>
            {match.matchDate
              ? match.matchDate.split('-').reverse().join('.')
              : '--.--.----'}
          </span>
          <input
            type="date"
            value={match.matchDate}
            disabled={isCompleted}
            onChange={(e) =>
              onUpdateMatch({
                ...match,
                matchDate: e.target.value,
                dateManuallyEdited: true,
                updatedAtIso: new Date().toISOString(),
              })
            }
            aria-label="Match Date"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-default"
          />
        </div>
      </div>

      {/* Target Point — STRICT RULE 4.9: ONLY VISIBLE IN GRAND FINALE */}
      {match.isGrandFinale && (
        <div className="space-y-0.5 sm:space-y-1 min-w-0">
          <label className="block text-[7.5px] sm:text-[9px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 px-1 truncate leading-none">
            TARGET POINT ({dict.scoreboard.grandFinaleBadge})
          </label>
          <div className="flex items-center gap-0.5 sm:gap-1 min-w-0">
            <CompactSelect
              value={[50, 100, 125, 150, 200].includes(match.targetPoints) ? String(match.targetPoints) : 'custom'}
              onChange={(val) => {
                if (val !== 'custom') {
                  const num = Number(val);
                  setCustomTargetInput(String(num));
                  handleTargetChange(num);
                }
              }}
              modalTitle={bn ? 'টার্গেট পয়েন্ট' : 'Target Point'}
              ariaLabel="Target point preset"
              className="flex-1 min-w-0 max-w-full rounded-full border border-rose-400/80 dark:border-rose-700 bg-rose-50/75 dark:bg-rose-950/40 px-1.5 sm:px-2.5 py-0.5 sm:py-1 text-[8.5px] sm:text-[11px] font-bold text-rose-900 dark:text-rose-200"
              options={[
                { value: '50', label: '50 pts', badge: '50' },
                { value: '100', label: '100 pts', badge: '100' },
                { value: '125', label: '125 pts', badge: '125' },
                { value: '150', label: '150 pts', badge: '150' },
                { value: '200', label: '200 pts', badge: '200' },
                { value: 'custom', label: 'Custom' },
              ]}
            />
            <input
              type="number"
              min={25}
              max={500}
              value={customTargetInput}
              onChange={(e) => setCustomTargetInput(e.target.value)}
              onBlur={() => handleTargetChange(Number(customTargetInput))}
              className="w-9 sm:w-14 shrink-0 rounded-full border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-950 px-1 sm:px-2 py-0.5 sm:py-1 text-[8.5px] sm:text-[11px] font-mono font-bold text-center text-slate-900 dark:text-white"
            />
          </div>
        </div>
      )}

      <div className="min-w-0">
        <label className="block text-[7px] sm:text-[9px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-0.5 px-1 leading-none">
          CATEGORY
        </label>
        <button
          type="button"
          onClick={() => setCategoryPickerOpen(true)}
          className="w-full min-w-0 max-w-full rounded-full border border-sky-400/80 dark:border-sky-700 bg-sky-50/75 dark:bg-sky-950/40 px-1.5 sm:px-2 py-0.5 sm:py-1 text-[8px] sm:text-[10.5px] font-bold text-slate-900 dark:text-white flex items-center justify-between gap-1 text-left"
        >
          <span className="truncate">{dict.categories[match.matchType]}</span>
          <ChevronDown className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-slate-500 shrink-0" />
        </button>
      </div>

      <div className="min-w-0">
        <label className="block text-[7px] sm:text-[9px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-0.5 px-1 leading-none">
          SCHEDULE
        </label>
        {categoryFixtures.length > 0 ? (
          <button
            type="button"
            onClick={() => setSchedulePickerOpen(true)}
            className="w-full min-w-0 max-w-full rounded-full border border-indigo-300/90 dark:border-indigo-700 bg-indigo-50/75 dark:bg-indigo-950/45 px-1.5 sm:px-2 py-0.5 sm:py-1 text-[8px] sm:text-[10.5px] font-bold text-indigo-950 dark:text-indigo-200 flex items-center justify-between gap-1 text-left"
          >
            <span className="truncate">{match.scheduleLabel || (bn ? 'ম্যাচ বাছাই করুন' : 'Select Fixture...')}</span>
            <ChevronDown className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-indigo-500 shrink-0" />
          </button>
        ) : (
          <input
            type="text"
            value={match.scheduleLabel}
            onChange={(e) =>
              onUpdateMatch({
                ...match,
                scheduleLabel: e.target.value,
                matchTitle: e.target.value,
                updatedAtIso: new Date().toISOString(),
              })
            }
            className="w-full min-w-0 max-w-full rounded-full border border-indigo-300/90 dark:border-indigo-700 bg-indigo-50/75 dark:bg-indigo-950/45 px-1 sm:px-2 py-0.5 sm:py-1 text-[8px] sm:text-[10.5px] font-bold text-center text-indigo-950 dark:text-indigo-200 truncate"
          />
        )}
      </div>

      <div className="min-w-0">
        <label className="block text-[7px] sm:text-[9px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-0.5 px-1 leading-none">
          STAGE
        </label>
        <div className="w-full min-w-0 max-w-full rounded-full border border-yellow-400/80 dark:border-yellow-700 bg-yellow-50/80 dark:bg-yellow-950/40 px-1 sm:px-2 py-0.5 sm:py-1 text-[8px] sm:text-[10.5px] font-bold text-yellow-950 dark:text-yellow-200 truncate text-center">
          {match.stageLabel || (isTeam ? '2×2 Team Match' : '100-Pt Standard')}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-1.5 sm:space-y-2 w-full max-w-[900px] mx-auto min-w-0">
      {/* Slim Single-Line 2x2 Team Score Summary Strip */}
      {isTeam && (
        <div className="grid grid-cols-2 gap-1 sm:gap-1.5">
          <div className="rounded-lg bg-white/92 dark:bg-slate-900/90 backdrop-blur-md border border-sky-300/90 dark:border-sky-800/70 px-2 py-0.5 sm:py-1 flex items-center justify-between gap-1.5 min-w-0 shadow-2xs">
            <span className="text-[9px] sm:text-[11px] font-bold uppercase text-sky-700 dark:text-sky-400 truncate">
              {match.players[0].teamName || 'Team A'} (P1+P3)
            </span>
            <span className="text-xs sm:text-sm font-black tabular-score text-sky-700 dark:text-sky-300 shrink-0 leading-none">
              {teamATotal}
            </span>
          </div>

          <div className="rounded-lg bg-white/92 dark:bg-slate-900/90 backdrop-blur-md border border-emerald-300/90 dark:border-emerald-800/70 px-2 py-0.5 sm:py-1 flex items-center justify-between gap-1.5 min-w-0 shadow-2xs">
            <span className="text-[9px] sm:text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-400 truncate">
              {match.players[1].teamName || 'Team B'} (P2+P4)
            </span>
            <span className="text-xs sm:text-sm font-black tabular-score text-emerald-700 dark:text-emerald-300 shrink-0 leading-none">
              {teamBTotal}
            </span>
          </div>
        </div>
      )}

      {/* UNIFIED SCOREBOARD CARD (Wider Player Columns + Compact Sidebar) */}
      <div className="rounded-2xl bg-white/92 dark:bg-slate-900/90 backdrop-blur-md border border-white/85 dark:border-slate-700/70 shadow-2xl p-1.5 sm:p-4 w-full min-w-0 overflow-visible">
        {/* MAIN 2-ZONE BODY: 4 Side-by-Side Vertical Player Cards (Left) + Compact Control Sidebar (Right) */}
        <div className="flex flex-row gap-1.5 sm:gap-3 md:gap-4 items-start min-w-0">
          {/* LEFT ZONE: 4 Wider Side-by-Side Vertical Player Columns */}
          <div className="flex-1 min-w-0 grid grid-cols-4 gap-[3px] sm:gap-2 items-stretch">
            {match.players.map((p, idx) => {
              const theme = PLAYER_THEMES[idx];
              const isActiveStarter = !awaitingNextStart && match.currentStarterIndex === idx;
              const isOut = p.totalPoints >= match.targetPoints;
              const draft = match.draftCells[idx];

              return (
                <div key={`player-col-${idx}`} className="min-w-0 flex flex-col gap-[3px] sm:gap-1">
                  {/* 1. Start Button (Matched to Undo button height; no auto-selection when awaiting next Start) */}
                  <button
                    type="button"
                    disabled={isCompleted}
                    onClick={() => handleStartButtonClick(idx as 0 | 1 | 2 | 3)}
                    className={`w-full min-w-0 h-6 sm:h-8 px-0.5 sm:px-1.5 rounded-lg sm:rounded-xl border text-[8.5px] sm:text-xs font-extrabold transition-all flex flex-row items-center justify-center gap-0.5 leading-none tabular-score shrink-0 whitespace-nowrap ${
                      isActiveStarter
                        ? 'bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 text-white border-rose-600 shadow-sm ring-1 ring-rose-300/90 dark:ring-rose-500/60'
                        : theme.startIdle
                    }`}
                    title={
                      awaitingNextStart
                        ? bn
                          ? `রাউন্ড ${match.rounds.length + 1} শুরু করতে চাপুন`
                          : `Tap to start Round ${match.rounds.length + 1}`
                        : undefined
                    }
                  >
                    {isActiveStarter && <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />}
                    <span>Start</span>
                    <span className="text-[7.5px] sm:text-[10px] opacity-90">({p.startCount})</span>
                  </button>

                  {/* 2. Continuous Vertical Player Score Card */}
                  <div
                    className={`flex-1 min-w-0 rounded-lg sm:rounded-xl border sm:border-2 ${theme.colBorder} bg-white dark:bg-slate-950/90 overflow-hidden flex flex-col`}
                  >
                    {/* Card Header (Matched to Undo / Start height) */}
                    <div
                      className={`${theme.headerTint} min-h-[24px] sm:min-h-[32px] px-0.5 sm:px-1.5 flex flex-col items-center justify-center shrink-0`}
                    >
                      <input
                        type="text"
                        value={p.playerName}
                        disabled={isTournamentLinked || isCompleted}
                        onChange={(e) => {
                          const val = e.target.value;
                          const updatedPlayers = match.players.map((pl, pIdx) =>
                            pIdx === idx ? { ...pl, playerName: val } : pl
                          ) as MatchRecord['players'];
                          onUpdateMatch({
                            ...match,
                            players: updatedPlayers,
                            updatedAtIso: new Date().toISOString(),
                          });
                        }}
                        className="w-full min-w-0 bg-transparent text-center text-[9.5px] sm:text-xs font-extrabold italic leading-tight py-0 focus:outline-none disabled:cursor-default truncate"
                        aria-label={`Player ${idx + 1} name`}
                      />
                      {(p.groupName || p.teamName) && (
                        <div className="text-[6.5px] sm:text-[9px] text-center opacity-80 truncate leading-none">
                          {p.groupName ? `Grp ${p.groupName}` : p.teamName}
                        </div>
                      )}
                    </div>

                    {/* Round Entries + Draft Input (Strict Center Alignment & Uniform Row Heights) */}
                    <div className="flex-1 flex flex-col">
                      {match.rounds.map((round, rIdx) => {
                        const cell = round.cells[idx];
                        const canEdit =
                          (!isCompleted || isAdmin) &&
                          round.roundEvent !== 'void' &&
                          round.roundEvent !== 'four_doubles';
                        return (
                          <div
                            key={`r${rIdx}-c${idx}`}
                            onClick={() => {
                              if (canEdit) {
                                setEditingCell({
                                  roundIndex: rIdx,
                                  slotIndex: idx as 0 | 1 | 2 | 3,
                                  value: String(cell.points),
                                  reason: '',
                                });
                              }
                            }}
                            className={`group relative h-5 sm:h-7 shrink-0 border-b border-slate-100 dark:border-slate-800/70 px-1 flex items-center justify-center text-center text-[10.5px] sm:text-xs font-extrabold tabular-score ${
                              round.isTieBreaker ? 'bg-rose-50/70 dark:bg-rose-950/25' : ''
                            } ${
                              canEdit ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900' : ''
                            }`}
                            title={
                              round.isTieBreaker
                                ? bn
                                  ? 'টাই-ব্রেকার রাউন্ড পয়েন্ট (মূল মোটের সাথে যুক্ত)'
                                  : 'Tie-Breaker round points (added to main total)'
                                : canEdit
                                ? 'Click to edit round score'
                                : undefined
                            }
                          >
                            {round.isTieBreaker && (
                              <span className="absolute top-px left-0.5 text-[5.5px] sm:text-[7px] font-black text-rose-600 dark:text-rose-400 leading-none pointer-events-none">
                                TB
                              </span>
                            )}
                            {round.roundEvent === 'void' || round.roundEvent === 'four_doubles' ? (
                              <span className="text-[8px] sm:text-[10px] font-bold text-slate-400 leading-none">
                                {round.roundEvent === 'four_doubles' ? '4D' : 'VOID'}
                              </span>
                            ) : (
                              <>
                                {cell.eventType === 'mit' ? (
                                  <span className="w-3.5 h-3.5 sm:w-[18px] sm:h-[18px] rounded-full bg-emerald-100 dark:bg-emerald-950 border border-emerald-500 text-emerald-700 dark:text-emerald-300 text-[9px] sm:text-[10.5px] font-extrabold inline-flex items-center justify-center leading-none">
                                    0
                                  </span>
                                ) : cell.eventType === 'hold' ? (
                                  <span className="px-1 py-[1px] rounded bg-yellow-100 dark:bg-yellow-950 border border-yellow-500 text-yellow-900 dark:text-yellow-200 text-[9.5px] sm:text-[11px] font-extrabold leading-none">
                                    {cell.points}
                                  </span>
                                ) : (
                                  <span className="text-slate-900 dark:text-slate-100 leading-none">
                                    {cell.points}
                                  </span>
                                )}

                                {/* Corner Micro-Badges (never shift score off vertical center axis) */}
                                {(cell.eventType === 'hold' || cell.isStarter) && (
                                  <span className="absolute top-px right-0.5 flex items-center gap-0.5 text-[6px] sm:text-[7.5px] font-black leading-none pointer-events-none">
                                    {cell.eventType === 'hold' && (
                                      <span className="text-yellow-700 dark:text-yellow-300">H</span>
                                    )}
                                    {cell.isStarter && (
                                      <span className="text-rose-600 dark:text-rose-400">S</span>
                                    )}
                                  </span>
                                )}
                              </>
                            )}

                            {canEdit && (
                              <span
                                className="hidden sm:inline-flex opacity-0 group-hover:opacity-100 absolute bottom-0.5 left-1 p-0.5 rounded text-slate-400 hover:text-blue-600 transition-opacity"
                                aria-hidden="true"
                              >
                                <Edit3 className="w-2.5 h-2.5" />
                              </span>
                            )}
                          </div>
                        );
                      })}

                      {/* Active Round Draft Input Pill (Hidden behind clean waiting indicator when awaiting next Start) */}
                      {!isCompleted && (
                        <div className="shrink-0 px-1 sm:px-2 py-1.5 sm:py-2 flex items-center justify-center">
                          {awaitingNextStart ? (
                            <div className="w-full h-7 sm:h-9 rounded-md sm:rounded-lg border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex items-center justify-center text-[9px] sm:text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                              —
                            </div>
                          ) : draft.eventType === 'mit' ? (
                            <button
                              type="button"
                              onClick={() => setTilePickerSlot(idx as 0 | 1 | 2 | 3)}
                              className="relative w-full h-7 sm:h-9 rounded-md sm:rounded-lg border-2 border-emerald-500 bg-emerald-100/95 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-200 flex items-center justify-center gap-1 text-[10px] sm:text-xs font-black tabular-score shadow-2xs"
                              title={bn ? 'MIT নির্ধারিত — পরিবর্তন করতে ট্যাপ করুন' : 'MIT marked — tap to change'}
                            >
                              {match.isTieBreakerActive && (
                                <span className="absolute top-0.5 left-1 text-[6px] sm:text-[7px] font-black text-rose-600 dark:text-rose-400 leading-none">
                                  TB
                                </span>
                              )}
                              <span className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-emerald-600 text-white text-[9px] sm:text-[10px] inline-flex items-center justify-center leading-none">
                                0
                              </span>
                              <span>MIT</span>
                            </button>
                          ) : draft.eventType === 'hold' ? (
                            <button
                              type="button"
                              onClick={() => setTilePickerSlot(idx as 0 | 1 | 2 | 3)}
                              className="relative w-full h-7 sm:h-9 rounded-md sm:rounded-lg border-2 border-yellow-500 bg-yellow-100/95 dark:bg-yellow-950/80 text-yellow-900 dark:text-yellow-200 flex items-center justify-center gap-1 text-[10px] sm:text-xs font-black tabular-score shadow-2xs"
                              title={bn ? 'Hold নির্ধারিত — পরিবর্তন করতে ট্যাপ করুন' : 'Hold marked — tap to change'}
                            >
                              {match.isTieBreakerActive && (
                                <span className="absolute top-0.5 left-1 text-[6px] sm:text-[7px] font-black text-rose-600 dark:text-rose-400 leading-none">
                                  TB
                                </span>
                              )}
                              <span>{draft.points}</span>
                              <span className="text-[8.5px] sm:text-[10px] px-1 rounded bg-yellow-500 text-slate-950">
                                H
                              </span>
                            </button>
                          ) : (
                            <div
                              className={`relative w-full h-7 sm:h-9 min-w-0 rounded-md sm:rounded-lg border flex items-center justify-center ${
                                match.isTieBreakerActive
                                  ? 'border-rose-400/90 dark:border-rose-700 bg-rose-50/75 dark:bg-rose-950/35'
                                  : 'border-slate-300/90 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-900'
                              }`}
                            >
                              {match.isTieBreakerActive && (
                                <span className="absolute top-0.5 left-1 text-[6px] sm:text-[7px] font-black text-rose-600 dark:text-rose-400 leading-none pointer-events-none">
                                  TB
                                </span>
                              )}
                              <input
                                type="number"
                                min={0}
                                max={168}
                                inputMode="numeric"
                                enterKeyHint="done"
                                placeholder="0"
                                value={draft.isEntered || draft.points > 0 ? draft.points : ''}
                                onChange={(e) =>
                                  handleDirectDraftPointChange(idx as 0 | 1 | 2 | 3, e.target.value)
                                }
                                onBlur={handleDirectDraftPointBlur}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.currentTarget.blur();
                                  }
                                }}
                                className="w-full h-full min-w-0 px-0 py-0 m-0 text-center font-mono font-bold text-[11px] sm:text-sm leading-none bg-transparent text-slate-800 dark:text-white placeholder:text-slate-400/70 focus:outline-none tabular-score [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                aria-label={`Draft score player ${idx + 1}`}
                              />
                              {draft.selectedTiles.length > 0 && (
                                <span className="hidden sm:inline absolute right-1.5 text-[9px] font-mono text-blue-600 dark:text-blue-400 pointer-events-none">
                                  {draft.selectedTiles.length}t
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Card Total Highlight (Matched to Undo button height, Live with Current Round Draft Points) */}
                    <div className={`${theme.totalTint} h-6 sm:h-8 flex items-center justify-center shrink-0`}>
                      <span
                        className={`text-xs sm:text-base font-black tabular-score leading-none ${
                          isOut
                            ? 'text-red-600 dark:text-red-400 line-through underline decoration-red-500'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {p.totalPoints +
                          (!isCompleted && !awaitingNextStart && draft.eventType !== 'mit' ? draft.points : 0)}
                      </span>
                    </div>

                    {/* Card Rank / Position Footer — STRICT RULE: BLANK BEFORE POINT ENTRY */}
                    <div
                      className={`${theme.rankTint} h-6 sm:h-8 px-1 flex items-center justify-center shrink-0`}
                    >
                      {!hasScoredRound || p.rank <= 0 ? (
                        <span className="inline-block leading-none" aria-hidden="true">
                          &nbsp;
                        </span>
                      ) : p.rank === 1 ? (
                        <span className="inline-flex items-center gap-0.5 px-1.5 sm:px-2 py-0.5 rounded bg-yellow-100 dark:bg-yellow-950 border border-yellow-500 text-yellow-900 dark:text-yellow-300 text-[9.5px] sm:text-xs font-black tabular-score leading-none">
                          <Award className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                          1
                        </span>
                      ) : (
                        <span className={`text-[10.5px] sm:text-sm font-black tabular-score leading-none ${theme.rankText}`}>
                          {p.rank}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 3. Touch-Friendly Point Entry Action Button Under Each Player Card (MIT & Hold integrated inside Tile Picker) */}
                  {!isCompleted && (
                    <div className="shrink-0 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (awaitingNextStart) {
                            showRoundWarning(
                              bn
                                ? 'নতুন রাউন্ড শুরু করতে যে প্লেয়ারের পালা তার Start বাটন চাপুন।'
                                : 'Tap the starting player’s Start button to begin the next round.'
                            );
                            return;
                          }
                          setTilePickerSlot(idx as 0 | 1 | 2 | 3);
                        }}
                        className={`w-full min-w-0 min-h-[32px] sm:min-h-[40px] py-1.5 sm:py-2 px-1 sm:px-2 rounded-lg sm:rounded-xl border border-black/10 dark:border-white/15 text-[8.5px] sm:text-xs font-extrabold leading-[1.15] shadow-sm active:scale-[0.98] transition-all flex items-center justify-center text-center whitespace-normal sm:whitespace-nowrap ${theme.btnPrimary} ${
                          awaitingNextStart ? 'opacity-50' : ''
                        }`}
                      >
                        {dict.actions.pointEntry}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* RIGHT ZONE: Compact Control Panel Sidebar (Clean Layout without Auto Save & Next Round Buttons) */}
          <aside className="flex flex-col w-[92px] sm:w-[154px] md:w-[192px] lg:w-[208px] shrink-0 gap-1 sm:gap-1.5 min-w-0">
            {renderMetadataSidebarFields()}

            {/* Count-Round Card */}
            <div className="rounded-lg sm:rounded-xl overflow-hidden border border-indigo-400/80 shadow-xs mt-0.5">
              <div className="bg-gradient-to-r from-indigo-600 to-blue-600 text-white text-[8px] sm:text-[11px] font-extrabold text-center py-0.5 sm:py-1 leading-tight">
                {dict.scoreboard.countRound}
              </div>
              <div className="bg-white dark:bg-slate-950/85 text-indigo-700 dark:text-indigo-300 text-sm sm:text-xl font-black text-center py-0.5 sm:py-1.5 tabular-score leading-tight">
                {displayRoundNumber}
              </div>
            </div>

            {/* Subtle Background Save Status Indicator (Non-button) */}
            <div
              role="status"
              aria-live="polite"
              className={`px-1 py-0.5 text-[9px] sm:text-[11px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap ${
                saveStatus === 'error'
                  ? 'text-rose-600 dark:text-rose-400'
                  : saveStatus === 'saving'
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {saveStatus === 'error' ? (
                <>
                  <CloudAlert className="w-3 h-3 shrink-0" />
                  <span>{bn ? 'সেভ ব্যর্থ' : 'Save Failed'}</span>
                </>
              ) : saveStatus === 'saving' ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                  <span>{bn ? 'সেভ হচ্ছে...' : 'Saving...'}</span>
                </>
              ) : (
                <>
                  <Check className="w-3 h-3 shrink-0" />
                  <span>{bn ? 'সেভড ✓' : 'Saved ✓'}</span>
                </>
              )}
            </div>

            <button
              type="button"
              disabled={match.rounds.length === 0 || (isCompleted && !isAdmin)}
              onClick={handleUndoLastRound}
              className="w-full h-6 sm:h-8 px-1 sm:px-3 rounded-lg sm:rounded-xl border border-yellow-400 dark:border-yellow-700 bg-yellow-50/90 dark:bg-yellow-950/40 hover:bg-yellow-100 disabled:opacity-45 text-yellow-900 dark:text-yellow-300 text-[8.5px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap"
            >
              <Undo2 className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 shrink-0" />
              {dict.actions.undo}
            </button>

            <button
              type="button"
              onClick={() => onNewMatch(match.matchType)}
              className="w-full py-1 sm:py-1.5 px-1 sm:px-3 rounded-lg sm:rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50/90 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-700 dark:text-rose-300 text-[8.5px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 shrink-0" />
              {dict.actions.newMatch}
            </button>

            {/* Compact More Options (⋮) Menu for CSV Export, Share & Audit History */}
            <div ref={moreMenuRef} className="relative pt-0.5">
              <button
                type="button"
                onClick={() => setMoreMenuOpen((v) => !v)}
                aria-expanded={moreMenuOpen}
                className="w-full py-1 sm:py-1.5 px-1.5 rounded-lg sm:rounded-xl border border-slate-300/90 dark:border-slate-700 bg-slate-50/95 dark:bg-slate-800/90 hover:bg-white dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-[8.5px] sm:text-xs font-bold flex items-center justify-center gap-1 shadow-xs whitespace-nowrap"
              >
                <MoreVertical className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span>{bn ? 'আরও অপশন' : 'More (⋮)'}</span>
              </button>

              {moreMenuOpen && (
                <div className="absolute right-0 bottom-full mb-1.5 z-30 w-56 sm:w-64 rounded-xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 shadow-2xl p-1.5 space-y-1">
                  {isCompleted && (
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        setShowWinModal(true);
                      }}
                      className="w-full p-2 rounded-lg bg-amber-50/90 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-300/70 dark:border-amber-700/60 text-left flex items-start gap-2.5 transition-colors"
                    >
                      <Trophy className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-amber-950 dark:text-amber-200 flex items-center gap-1">
                          <span>{bn ? 'সেলিব্রেশন ও ফলাফল' : 'Celebration & Winner'}</span>
                          <Sparkles className="w-3 h-3 text-amber-500" />
                        </div>
                        <div className="text-[10px] text-amber-800/80 dark:text-amber-300/80 leading-snug">
                          {bn
                            ? 'উইনার পপ-আপ ও আতশবাজি দেখুন'
                            : 'Open winner popup & fireworks'}
                        </div>
                      </div>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      handleExportCsv();
                    }}
                    className="w-full p-2 rounded-lg hover:bg-sky-50 dark:hover:bg-slate-800 text-left flex items-start gap-2.5 transition-colors"
                  >
                    <Download className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {bn ? 'CSV ডাউনলোড (Export)' : 'CSV — Export Data'}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
                        {bn
                          ? 'Excel/Sheets-এ খোলার জন্য রাউন্ড ও র‍্যাঙ্ক শিট'
                          : 'Spreadsheet CSV of players, rounds, ranks & date'}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      onShareLive(match);
                    }}
                    className="w-full p-2 rounded-lg hover:bg-purple-50 dark:hover:bg-slate-800 text-left flex items-start gap-2.5 transition-colors"
                  >
                    <Share2 className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {bn ? 'ম্যাচ শেয়ার করুন' : 'Share Live Link'}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
                        {bn
                          ? 'লাইভ স্কোর লিংক কপি বা শেয়ার করুন'
                          : 'Copy or share live spectator match link'}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setShowAuditModal(true);
                    }}
                    className="w-full p-2 rounded-lg hover:bg-emerald-50 dark:hover:bg-slate-800 text-left flex items-start gap-2.5 transition-colors"
                  >
                    <History className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {bn ? 'অডিট হিস্ট্রি' : 'Audit — Activity History'}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
                        {bn
                          ? 'স্কোর পরিবর্তন, আনডু ও ম্যাচ হিস্ট্রি দেখুন'
                          : 'Score changes, undos, resets & rank logs'}
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* 28-Tile Domino Picker Modal (with unified Clear | MIT | Hold | Point footer & strict validation) */}
      {tilePickerSlot !== null && (() => {
        const { mitSlot, holdSlot } = getActiveRoundEndingState(match.draftCells);
        const otherEnteredCount = [0, 1, 2, 3].filter(
          (i) => i !== tilePickerSlot && isDraftCellReady(match.draftCells[i])
        ).length;
        const mustDeclareMitOrHold =
          mitSlot === null && holdSlot === null && otherEnteredCount === 3;
        return (
          <DominoTilePickerModal
            isOpen={true}
            language={language}
            slotIndex={tilePickerSlot}
            playerName={match.players[tilePickerSlot].playerName}
            playerColorClass={PLAYER_THEMES[tilePickerSlot].dot}
            holdThreshold={match.holdThreshold}
            initialSelectedTiles={match.draftCells[tilePickerSlot].selectedTiles}
            claimedTiles={findClaimedTilesForOtherSlots(
              match.draftCells,
              tilePickerSlot,
              match.players
            )}
            activeMitSlot={mitSlot}
            activeMitPlayerName={mitSlot !== null ? match.players[mitSlot].playerName : null}
            activeHoldSlot={holdSlot}
            activeHoldPlayerName={holdSlot !== null ? match.players[holdSlot].playerName : null}
            mustDeclareMitOrHold={mustDeclareMitOrHold}
            onConfirm={(tiles, pts) => handleApplyTilePicker(tilePickerSlot, tiles, pts)}
            onTriggerMit={() => handleDirectMit(tilePickerSlot)}
            onTriggerHold={(tiles, pts) => handleHoldFromTilePicker(tilePickerSlot, tiles, pts)}
            onTriggerFourDoublesVoid={(tiles) => handleTriggerFourDoublesVoid(tilePickerSlot, tiles)}
            onTileTapSound={onSoundTileTap}
            onNotifyWarning={showRoundWarning}
            onClose={() => setTilePickerSlot(null)}
          />
        );
      })()}

      {/* Score Correction Modal */}
      {editingCell &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Edit Round #{match.rounds[editingCell.roundIndex]?.roundNumber} Score
            </h3>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Player: <strong>{match.players[editingCell.slotIndex].playerName}</strong>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-300">
                Corrected Points
              </label>
              <input
                type="number"
                min={0}
                max={168}
                value={editingCell.value}
                onChange={(e) => setEditingCell({ ...editingCell, value: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono font-bold text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-300">
                Audit Reason
              </label>
              <input
                type="text"
                placeholder="e.g., Tile recount correction"
                value={editingCell.reason}
                onChange={(e) => setEditingCell({ ...editingCell, reason: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEditedCell}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                Save Correction
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}

      {/* Audit / Match Activity History Modal */}
      {showAuditModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-lg max-h-[88dvh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-blue-600" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {bn ? 'ম্যাচ অডিট ও অ্যাক্টিভিটি হিস্ট্রি' : 'Match Audit & Activity History'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAuditModal(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto space-y-3">
                {match.corrections.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      {bn ? 'স্কোর সংশোধন' : 'Score Corrections'}
                    </div>
                    <div className="divide-y divide-slate-200 dark:divide-slate-800">
                      {match.corrections.map((c) => (
                        <div key={c.auditId} className="py-2 text-xs space-y-0.5">
                          <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                            <span>
                              Round #{c.roundNumber} · {c.playerName}
                            </span>
                            <span className="font-mono text-blue-600 dark:text-blue-400">
                              {c.oldPoints} → {c.newPoints} pts
                            </span>
                          </div>
                          <div className="text-slate-500 dark:text-slate-400">
                            By {c.actorName} · {c.reason} · {new Date(c.timestamp).toLocaleString()}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {auditLogs.filter((l) => l.targetPath.includes(match.matchId)).length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      {bn ? 'ম্যাচ অ্যাক্টিভিটি লগ (রাউন্ড / আনডু / রিসেট)' : 'Match Activity Log (Rounds, Undos & Resets)'}
                    </div>
                    <div className="divide-y divide-slate-200 dark:divide-slate-800">
                      {auditLogs
                        .filter((l) => l.targetPath.includes(match.matchId))
                        .slice(0, 30)
                        .map((log) => (
                          <div key={log.auditId} className="py-2 text-xs space-y-0.5">
                            <div className="font-bold text-slate-900 dark:text-white">{log.summary}</div>
                            <div className="text-slate-500 dark:text-slate-400">
                              {log.actorEmail} · {new Date(log.timestamp).toLocaleString()}
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {match.corrections.length === 0 &&
                  auditLogs.filter((l) => l.targetPath.includes(match.matchId)).length === 0 && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                      No score changes, undos, or match activity recorded yet.
                    </p>
                  )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Category Switch Confirmation */}
      <ConfirmModal
        isOpen={pendingCategoryChange !== null}
        title={bn ? 'ম্যাচ ক্যাটাগরি পরিবর্তন?' : 'Switch Match Category?'}
        message={
          bn
            ? 'বর্তমান ম্যাচে রাউন্ড রেকর্ড রয়েছে। নতুন ক্যাটাগরিতে গেলে বর্তমান ম্যাচটি সংরক্ষিত থাকবে এবং নতুন ম্যাচ শুরু হবে।'
            : 'The current match already has recorded rounds. Your current match stays saved in History, and a fresh scoreboard will open for the selected category.'
        }
        confirmLabel={dict.actions.confirm}
        cancelLabel={dict.actions.cancel}
        onConfirm={() => {
          if (pendingCategoryChange) {
            onNewMatch(pendingCategoryChange);
          }
          setPendingCategoryChange(null);
        }}
        onCancel={() => setPendingCategoryChange(null)}
      />

      {/* Tie-Breaker Round Popup Over Scoreboard */}
      {showTieBreakerPopup && !isCompleted && match.isTieBreakerActive &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-label={bn ? 'টাই-ব্রেকার রাউন্ড' : 'Tie-Breaker Round'}
          >
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border-2 border-rose-500/80 shadow-2xl p-4 sm:p-5 space-y-3.5 text-center">
              <div className="mx-auto w-11 h-11 rounded-full bg-rose-100 dark:bg-rose-950/70 border border-rose-300 dark:border-rose-700 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-rose-600 dark:text-rose-400" />
              </div>

              <div className="space-y-1.5">
                <div className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black uppercase tracking-wider">
                  {bn ? 'টাই-ব্রেকার অ্যালার্ট' : 'TIE-BREAKER ALERT'}
                </div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
                  {bn ? 'এর পরের রাউন্ড টাই-ব্রেকার রাউন্ড' : 'Next Round is a Tie-Breaker Round'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {bn
                    ? 'স্কোর সমান হওয়ায় এই ম্যাচের পরবর্তী রাউন্ড টাই-ব্রেকার রাউন্ড হিসেবে খেলা হবে। টাই-ব্রেকার রাউন্ডের পয়েন্ট মূল মোট পয়েন্টের সাথেই যোগ হবে।'
                    : 'Current standings are tied. The next round will be played as a Tie-Breaker Round, and its points will add directly to each player’s main total score.'}
                </p>
              </div>

              {/* Current Score Summary Pills */}
              <div className="grid grid-cols-4 gap-1.5 pt-0.5">
                {match.players.map((pl, pIdx) => (
                  <div
                    key={`tb-pill-${pIdx}`}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-1 py-1.5 text-center min-w-0"
                  >
                    <div className="text-[9px] font-bold text-slate-500 dark:text-slate-400 truncate">
                      {pl.playerName}
                    </div>
                    <div className="text-xs sm:text-sm font-black tabular-score text-slate-900 dark:text-white">
                      {pl.totalPoints}
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleStartTieBreakerRound}
                className="w-full h-11 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 text-white text-xs sm:text-sm font-black tracking-wide shadow-md active:scale-[0.98] transition-all flex items-center justify-center gap-1.5"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{bn ? 'টাই-ব্রেকার রাউন্ড শুরু করুন' : 'Start Tie-Breaker Round'}</span>
              </button>
            </div>
          </div>,
          document.body
        )}

      {/* Win Celebration Modal */}
      <WinCelebrationModal
        isOpen={showWinModal}
        language={language}
        match={match}
        onClose={() => setShowWinModal(false)}
        onReviewScores={() => setShowWinModal(false)}
        onShare={() => onShareLive(match)}
        onNewMatch={() => {
          setShowWinModal(false);
          onNewMatch(match.matchType);
        }}
      />

      {/* Compact Custom Category Picker Modal */}
      {categoryPickerOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[105] flex items-center justify-center bg-slate-950/55 backdrop-blur-[1px] p-3"
            onClick={() => setCategoryPickerOpen(false)}
          >
            <div
              className="w-full max-w-xs sm:max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-sky-50/80 dark:bg-slate-800/70">
                <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wide text-slate-800 dark:text-slate-100">
                  {bn ? 'ম্যাচ ক্যাটাগরি নির্বাচন' : 'Select Match Category'}
                </span>
                <button
                  type="button"
                  onClick={() => setCategoryPickerOpen(false)}
                  className="p-1 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                  aria-label="Close"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="p-1.5 space-y-1 max-h-[70vh] overflow-y-auto">
                {categoryChoices.map((opt) => {
                  const selected = match.matchType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setCategoryPickerOpen(false);
                        handleCategoryDropdown(opt.value);
                      }}
                      className={`w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition-colors border ${
                        selected
                          ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-400 dark:border-blue-600'
                          : 'bg-white dark:bg-slate-900 border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/80'
                      }`}
                    >
                      <div className="min-w-0">
                        <div
                          className={`text-[11px] sm:text-xs font-bold leading-snug ${
                            selected
                              ? 'text-blue-700 dark:text-blue-300'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {opt.label}
                        </div>
                        <div className="text-[9.5px] font-medium text-slate-500 dark:text-slate-400">
                          {opt.subtitle}
                        </div>
                      </div>
                      {selected && <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Compact Organized Schedule Fixture Picker Modal */}
      {schedulePickerOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[105] flex items-center justify-center bg-slate-950/55 backdrop-blur-[1px] p-3"
            onClick={() => setSchedulePickerOpen(false)}
          >
            <div
              className="w-full max-w-sm sm:max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[78vh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-indigo-50/85 dark:bg-slate-800/80 shrink-0">
                <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wide text-indigo-950 dark:text-indigo-200">
                  {bn ? 'ম্যাচ শিডিউল নির্বাচন' : 'Select Match Schedule'}
                </span>
                <button
                  type="button"
                  onClick={() => setSchedulePickerOpen(false)}
                  className="p-1 rounded-lg hover:bg-indigo-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                  aria-label="Close"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="p-2 space-y-2.5 overflow-y-auto">
                {groupedCategoryFixtures.map((group) => (
                  <div key={group.tournament.tournamentId} className="space-y-1">
                    <div className="sticky top-0 z-10 px-2 py-1 rounded-lg bg-indigo-100/95 dark:bg-indigo-950/90 border border-indigo-200/80 dark:border-indigo-800/70 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wide text-indigo-900 dark:text-indigo-200 truncate">
                        {group.tournament.tournamentName}
                      </span>
                      <span className="text-[9.5px] font-bold text-indigo-700 dark:text-indigo-300 shrink-0">
                        {group.fixtures.length} {bn ? 'ম্যাচ' : 'Matches'}
                      </span>
                    </div>

                    <div className="space-y-1">
                      {group.fixtures.map((fix) => {
                        const selected = match.fixtureId === fix.fixtureId;
                        const matchupText =
                          fix.teamAName && fix.teamBName
                            ? `${fix.teamAName} vs ${fix.teamBName}`
                            : fix.participantNames.join(' · ');
                        return (
                          <button
                            key={fix.fixtureId}
                            type="button"
                            onClick={() => {
                              setSchedulePickerOpen(false);
                              onSelectTournamentFixture(group.tournament, fix);
                            }}
                            className={`w-full px-2 py-1.5 rounded-xl text-left flex items-center justify-between gap-2 transition-colors border ${
                              selected
                                ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-400 dark:border-blue-600'
                                : 'bg-slate-50/70 dark:bg-slate-950/60 border-slate-200/70 dark:border-slate-800 hover:bg-sky-50 dark:hover:bg-slate-800/80'
                            }`}
                          >
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="px-1.5 py-0.2 rounded bg-indigo-600 text-white text-[9px] font-black tabular-score leading-tight">
                                  M{String(fix.matchNumber).padStart(2, '0')}
                                </span>
                                <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                                  {fix.roundName}
                                </span>
                                {fix.status === 'completed' && (
                                  <span className="px-1 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[8.5px] font-extrabold">
                                    {bn ? 'সম্পন্ন' : 'Done'}
                                  </span>
                                )}
                              </div>
                              <div
                                className={`text-[11px] font-bold leading-snug truncate ${
                                  selected
                                    ? 'text-blue-800 dark:text-blue-200'
                                    : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {matchupText}
                              </div>
                            </div>
                            {selected && (
                              <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
