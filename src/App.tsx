import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Archive,
  Award,
  BarChart3,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Home,
  LogIn,
  LogOut,
  Menu,
  Play,
  ShieldCheck,
  Smartphone,
  Trophy,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { AdminDashboardModal } from './components/admin/AdminDashboardModal';
import { BrandLogo } from './components/common/BrandLogo';
import { usePWAInstall } from './hooks/usePWAInstall';
import { CreatorFooter } from './components/common/CreatorFooter';
import { HomeDashboard } from './components/home/HomeDashboard';
import { IndividualProfileModule } from './components/individual/IndividualProfileModule';
import { FriendlyIndividualModule } from './components/match/FriendlyIndividualModule';
import { ReportsHubModule } from './components/reports/ReportsHubModule';
import { ResultsAndArchiveModule } from './components/results/ResultsAndArchiveModule';
import { MatchScoreboard } from './components/scoreboard/MatchScoreboard';
import { SettingsModal, WALLPAPER_OPTIONS } from './components/settings/SettingsModal';
import { SpectatorLiveView } from './components/spectator/SpectatorLiveView';
import { StandingsModule } from './components/standings/StandingsModule';
import { Team2x2Module } from './components/tournament/Team2x2Module';
import { TournamentHubModule } from './components/tournament/TournamentHubModule';
import {
  createEmptyDraftCells,
  deriveMatchTitleFromPlayers,
  evaluateMatchState,
  isTeamCategory,
  isUnplayedBlankMatch,
} from './engine/scoringEngine';
import { createTournamentRecord } from './engine/tournamentEngine';
import { t } from './i18n/translations';
import { auth, googleProvider, testConnection } from './services/firebase';
import {
  deleteMatchFromFirestore,
  ensureUserProfileInFirestore,
  isUserAdmin,
  publishLiveShareSnapshot,
  subscribePublicLiveShares,
  subscribeUserMatches,
  syncMatchToFirestore,
  syncSettingsToFirestore,
  syncTournamentToFirestore,
  wipeUserCloudData,
  writeAuditLogToFirestore,
} from './services/firestoreSync';
import {
  clearCloudWipePending,
  clearWorkspaceFromLocal,
  DEFAULT_SETTINGS,
  hasAppliedLocalResetEpoch,
  isCloudWipePending,
  loadWorkspaceFromLocal,
  markCloudWipePending,
  markLocalResetEpochApplied,
  saveWorkspaceToLocal,
} from './services/localStore';
import {
  AuditLogEntry,
  LiveShareSnapshot,
  MatchCategory,
  MatchRecord,
  NavTab,
  TournamentFixture,
  TournamentRecord,
  UserSettings,
  WorkspaceBackup,
} from './types/domino';
import {
  playMitFanfare,
  playPointChime,
  playTileClack,
  playVictoryFanfare,
} from './utils/soundEngine';

function createInitialTournaments(userId: string): TournamentRecord[] {
  return [
    createTournamentRecord(userId, 'team_knockout_16'),
    createTournamentRecord(userId, 'team_knockout_8'),
    createTournamentRecord(userId, 'rotational_league_16'),
    createTournamentRecord(userId, 'rotational_league_12'),
    createTournamentRecord(userId, 'rotational_league_8'),
    createTournamentRecord(userId, 'individual_knockout_16'),
    createTournamentRecord(userId, 'individual_knockout_8'),
  ];
}

function getLocalIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function createFreshMatch(
  userId: string,
  category: MatchCategory = 'individual',
  holdThreshold: 5 | 7 | 10 = 7,
  options?: {
    playerNames?: [string, string, string, string];
    teamAName?: string;
    teamBName?: string;
    scheduleLabel?: string;
    tournament?: TournamentRecord;
    fixture?: TournamentFixture;
  }
): MatchRecord {
  const today = getLocalIsoDate();
  const nowIso = new Date().toISOString();
  const isTeam = isTeamCategory(category);
  const isGrandFinale = Boolean(options?.fixture?.isGrandFinale);
  const targetPoints = isGrandFinale ? options?.tournament?.grandFinalTarget || 100 : 100;

  const defaultNames: [string, string, string, string] = options?.playerNames || [
    'Player 1',
    'Player 2',
    'Player 3',
    'Player 4',
  ];

  const slotData = options?.fixture?.slotNumbers.map((sNum) =>
    options.tournament?.slots.find((s) => s.slotNumber === sNum)
  );

  const players = ([0, 1, 2, 3] as const).map((idx) => {
    let pName = defaultNames[idx];
    let pId = `p_local_${idx + 1}`;
    let teamName: string | undefined;
    let groupName: string | undefined;

    if (isTeam) {
      if (slotData && slotData.length === 2) {
        const s = idx === 0 || idx === 2 ? slotData[0] : slotData[1];
        const isFirstMember = idx === 0 || idx === 1;
        teamName = s?.teamName || (idx === 0 || idx === 2 ? 'Team A' : 'Team B');
        pName = isFirstMember
          ? s?.player1Name || `${teamName} P1`
          : s?.player2Name || `${teamName} P2`;
        pId = isFirstMember ? s?.player1Id || `p_${idx}` : s?.player2Id || `p_${idx}`;
      } else {
        teamName = idx === 0 || idx === 2 ? options?.teamAName || 'Team A' : options?.teamBName || 'Team B';
      }
    } else if (slotData && slotData[idx]) {
      pName = slotData[idx]!.player1Name || slotData[idx]!.teamName || defaultNames[idx];
      pId = slotData[idx]!.player1Id || pId;
      groupName = slotData[idx]!.groupName;
    }

    return {
      slotIndex: idx,
      playerId: pId,
      playerName: pName,
      groupName,
      teamName,
      startCount: 0,
      mitCount: 0,
      holdCount: 0,
      totalPoints: 0,
      rank: 0,
      rankingPoints: 10.0,
      isOut: false,
    };
  }) as MatchRecord['players'];

  const scheduleLabel = options?.fixture
    ? `${options.tournament?.tournamentName || 'Tournament'} • ${options.fixture.roundName}`
    : options?.scheduleLabel
    ? options.scheduleLabel
    : category === 'team_friendly'
    ? '2×2 Team Friendly Match'
    : '1v1v1v1 Individual Match';

  const matchTitle = options?.fixture
    ? `Match ${String(options.fixture.matchNumber).padStart(2, '0')} · ${
        options.fixture.teamAName && options.fixture.teamBName
          ? `${options.fixture.teamAName} vs ${options.fixture.teamBName}`
          : players.map((p) => p.playerName).join(' vs ')
      }`
    : isTeam
    ? `${players[0].teamName || 'Team A'} vs ${players[1].teamName || 'Team B'}`
    : `${players[0].playerName} vs ${players[1].playerName} vs ${players[2].playerName} vs ${players[3].playerName}`;

  return {
    matchId: `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    userId,
    matchType: category,
    matchDate: today,
    matchTitle,
    scheduleLabel,
    tournamentId: options?.tournament?.tournamentId,
    tournamentName: options?.tournament?.tournamentName,
    tournamentType: options?.tournament?.tournamentType,
    stageLabel: options?.fixture?.roundName,
    fixtureId: options?.fixture?.fixtureId,
    isGrandFinale,
    targetPoints,
    holdThreshold,
    currentStatus: 'live',
    players,
    rounds: [],
    draftCells: createEmptyDraftCells(),
    currentStarterIndex: 0,
    awaitingNextStart: false,
    isTieBreakerActive: false,
    viewerCount: 1,
    corrections: [],
    startTime: nowIso,
    updatedAtIso: nowIso,
  };
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [initialOnlineRoomCode] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('onlineRoom');
  });
  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    if (typeof window !== 'undefined') {
      if (new URLSearchParams(window.location.search).get('onlineRoom')) {
        return 'friendly';
      }
      try {
        const savedTab = window.localStorage.getItem('dp_active_tab_v1') as NavTab | null;
        const validTabs: NavTab[] = [
          'home',
          'scoreboard',
          'friendly',
          'team2x2',
          'tournament',
          'standings',
          'individual',
          'results',
          'history',
          'reports',
        ];
        if (savedTab && validTabs.includes(savedTab)) {
          return savedTab;
        }
      } catch {
        // Ignore storage errors
      }
    }
    return 'home';
  });

  useEffect(() => {
    try {
      window.localStorage.setItem('dp_active_tab_v1', activeTab);
    } catch {
      // Ignore storage errors
    }
  }, [activeTab]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [matchMenuOpen, setMatchMenuOpen] = useState(false);
  const [desktopMatchMenuOpen, setDesktopMatchMenuOpen] = useState(false);
  const desktopMatchMenuRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileBackdropRef = useRef<HTMLDivElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [inspectPlayerName, setInspectPlayerName] = useState<string>('');
  const [spectatorShareId, setSpectatorShareId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('live');
  });
  const [installPromptMode, setInstallPromptMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('install') === '1';
  });
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const { isInstallable, isInstalled, isIOS, isInIframe, install: triggerPwaInstall } = usePWAInstall();

  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [tournaments, setTournaments] = useState<TournamentRecord[]>(() =>
    createInitialTournaments('guest_local')
  );
  const [matches, setMatches] = useState<MatchRecord[]>(() => [
    createFreshMatch('guest_local', 'individual', DEFAULT_SETTINGS.holdThreshold),
  ]);
  const [activeMatchId, setActiveMatchId] = useState<string>('');
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [publicShares, setPublicShares] = useState<LiveShareSnapshot[]>([]);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('saved');
  const saveSeqRef = useRef(0);
  const hydratedWorkspaceRef = useRef<string | null>(null);

  const isAdmin = isUserAdmin(user);
  const workspaceKey = user ? user.uid : 'guest_local';
  const actorUid = user?.uid || 'guest_local';
  const actorName = user?.displayName || user?.email?.split('@')[0] || 'Local Operator';
  const dict = t(settings.language);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  // Theme & Dark Mode Sync
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
  }, [settings.theme]);

  // Display Zoom Sync (75% - 125%)
  useEffect(() => {
    const zoom = Math.min(125, Math.max(75, settings.uiZoom || 100));
    document.documentElement.style.fontSize = `${(zoom / 100) * 16}px`;
  }, [settings.uiZoom]);

  // Verify Firestore connection & Auth state
  useEffect(() => {
    void testConnection();
    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        try {
          await ensureUserProfileInFirestore(currentUser);
        } catch {
          // Non-fatal offline tolerance
        }
      }
    });
    return () => unsubAuth();
  }, []);

  // Subscribe to Public Live Shares for Home Live Feed
  useEffect(() => {
    try {
      const unsub = subscribePublicLiveShares((shares) => {
        setPublicShares(shares);
      });
      return () => unsub();
    } catch {
      return undefined;
    }
  }, []);

  // Load workspace from IndexedDB whenever workspaceKey changes (user/guest isolation)
  useEffect(() => {
    if (!authReady) return;
    let active = true;
    (async () => {
      const needsCleanReset = !hasAppliedLocalResetEpoch(workspaceKey);
      if (needsCleanReset) {
        markCloudWipePending(workspaceKey);
        markLocalResetEpochApplied(workspaceKey);
        await clearWorkspaceFromLocal(workspaceKey);
        if (!active) return;
        const freshTrns = createInitialTournaments(workspaceKey);
        const freshMatch = createFreshMatch(workspaceKey, 'individual', DEFAULT_SETTINGS.holdThreshold);
        setSettings({ ...DEFAULT_SETTINGS, userId: workspaceKey });
        setTournaments(freshTrns);
        setMatches([freshMatch]);
        setActiveMatchId(freshMatch.matchId);
        setAuditLogs([]);
        setActiveTab('home');
        hydratedWorkspaceRef.current = workspaceKey;
        showToast(
          DEFAULT_SETTINGS.language === 'bn'
            ? 'অ্যাপ রিসেট সম্পন্ন হয়েছে — নতুন করে শুরু করুন'
            : 'App reset complete — ready for new names & matches'
        );
        return;
      }

      const saved = await loadWorkspaceFromLocal(workspaceKey);
      if (!active) return;

      if (saved && Array.isArray(saved.tournaments) && saved.tournaments.length >= 7) {
        setSettings({ ...DEFAULT_SETTINGS, ...saved.settings, userId: workspaceKey });
        setTournaments(saved.tournaments);
        const todayLocal = getLocalIsoDate();
        const rawMatches =
          saved.matches && saved.matches.length > 0
            ? saved.matches
            : [createFreshMatch(workspaceKey, 'individual', saved.settings?.holdThreshold || 7)];
        const loadedMatches = rawMatches.map((m) => {
          const evaluated = evaluateMatchState(m);
          const isUntouchedFresh =
            !m.dateManuallyEdited &&
            m.rounds.length === 0 &&
            m.currentStatus !== 'completed' &&
            (!m.corrections || m.corrections.length === 0);
          return {
            ...m,
            matchDate: isUntouchedFresh ? todayLocal : m.matchDate,
            players: evaluated.players,
            isTieBreakerActive: evaluated.isTieBreakerActive,
          };
        });
        setMatches(loadedMatches);
        setActiveMatchId(saved.activeMatchId || loadedMatches[0].matchId);
        setAuditLogs(saved.auditLogs || []);
      } else {
        const freshTrns = createInitialTournaments(workspaceKey);
        const freshMatch = createFreshMatch(workspaceKey, 'individual', DEFAULT_SETTINGS.holdThreshold);
        setSettings({ ...DEFAULT_SETTINGS, userId: workspaceKey });
        setTournaments(freshTrns);
        setMatches([freshMatch]);
        setActiveMatchId(freshMatch.matchId);
        setAuditLogs([]);
      }
      hydratedWorkspaceRef.current = workspaceKey;
    })();
    return () => {
      active = false;
    };
  }, [authReady, showToast, workspaceKey]);

  // Persist workspace to localStorage (sync) + IndexedDB on state updates
  useEffect(() => {
    if (hydratedWorkspaceRef.current !== workspaceKey) return;
    void saveWorkspaceToLocal(workspaceKey, {
      matches,
      tournaments,
      auditLogs,
      settings,
      activeMatchId,
    });
  }, [workspaceKey, matches, tournaments, auditLogs, settings, activeMatchId]);

  // Sync & merge matches from Firestore for signed-in users (preserves local draft edits if newer)
  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    let unsub: (() => void) | undefined;
    (async () => {
      try {
        if (!hasAppliedLocalResetEpoch(workspaceKey) || isCloudWipePending(workspaceKey)) {
          await wipeUserCloudData(user);
          clearCloudWipePending(workspaceKey);
        }
        if (!active) return;
        unsub = subscribeUserMatches(user.uid, (cloudMatches) => {
          if (!active || hydratedWorkspaceRef.current !== workspaceKey || cloudMatches.length === 0) return;
          setMatches((prev) => {
            let changed = false;
            const byId = new Map(prev.map((m) => [m.matchId, m]));
            for (const cm of cloudMatches) {
              if (!cm.matchId || !cm.players || cm.players.length !== 4) continue;
              const existing = byId.get(cm.matchId);
              const cloudTime = cm.updatedAtIso ? Date.parse(cm.updatedAtIso) || 0 : 0;
              const localTime = existing?.updatedAtIso ? Date.parse(existing.updatedAtIso) || 0 : 0;
              if (!existing || cloudTime > localTime + 1500) {
                const fallback = createFreshMatch(user.uid, cm.matchType || 'individual', cm.holdThreshold || 7);
                const merged: MatchRecord = {
                  ...fallback,
                  ...cm,
                  matchTitle: cm.matchTitle || cm.scheduleLabel || fallback.matchTitle,
                  scheduleLabel: cm.scheduleLabel || fallback.scheduleLabel,
                  rounds: cm.rounds || [],
                  draftCells:
                    cm.draftCells && cm.draftCells.length === 4
                      ? (cm.draftCells as MatchRecord['draftCells'])
                      : createEmptyDraftCells(),
                  currentStarterIndex: (cm.currentStarterIndex ?? 0) as 0 | 1 | 2 | 3,
                  awaitingNextStart: Boolean(cm.awaitingNextStart),
                  corrections: cm.corrections || existing?.corrections || [],
                };
                const evaluated = evaluateMatchState(merged);
                byId.set(cm.matchId, {
                  ...merged,
                  players: evaluated.players,
                  isTieBreakerActive: evaluated.isTieBreakerActive,
                });
                changed = true;
              }
            }
            if (!changed) return prev;
            return Array.from(byId.values()).sort((a, b) =>
              (b.updatedAtIso || '').localeCompare(a.updatedAtIso || '')
            );
          });
        });
      } catch {
        // Offline / rule fallback
      }
    })();
    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [authReady, user, workspaceKey]);

  const activeMatch = useMemo(() => {
    return matches.find((m) => m.matchId === activeMatchId) || matches[0];
  }, [matches, activeMatchId]);

  const appendAudit = useCallback(
    (action: string, targetPath: string, summary: string) => {
      const entry: AuditLogEntry = {
        auditId: `aud_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        userId: actorUid,
        actorUid,
        actorEmail: user?.email || 'local@dominospittu',
        action,
        targetPath,
        summary,
        timestamp: new Date().toISOString(),
      };
      setAuditLogs((prev) => [entry, ...prev].slice(0, 300));
      if (user) {
        void writeAuditLogToFirestore(user, entry).catch(() => {});
      }
    },
    [actorUid, user]
  );

  // Propagate completed match outcome to linked Tournament fixture & advance winner automatically
  const propagateMatchCompletionToTournament = useCallback(
    (completedMatch: MatchRecord) => {
      if (!completedMatch.tournamentId || !completedMatch.fixtureId || !completedMatch.finalResults) return;

      setTournaments((prev) =>
        prev.map((trn) => {
          if (trn.tournamentId !== completedMatch.tournamentId) return trn;
          const targetFixture = trn.fixtures.find((f) => f.fixtureId === completedMatch.fixtureId);
          if (!targetFixture) return trn;

          const res = completedMatch.finalResults!;
          const is2x2 = trn.tournamentType.startsWith('team_knockout');
          const isIndKo = trn.tournamentType.startsWith('individual_knockout');

          let winnerSlots: number[] = [];
          let winnerLabel = res.winnerNames.join(' & ');
          let loserLabel = res.loserNames.join(' & ');
          let scoreSummary = '';

          if (is2x2 && targetFixture.slotNumbers.length === 2) {
            const slotA = targetFixture.slotNumbers[0];
            const slotB = targetFixture.slotNumbers[1];
            const aWon = res.winningTeam === 'Team A';
            winnerSlots = [aWon ? slotA : slotB];
            winnerLabel = res.winningTeamName || (aWon ? targetFixture.teamAName || 'Team A' : targetFixture.teamBName || 'Team B');
            loserLabel = res.losingTeamName || (aWon ? targetFixture.teamBName || 'Team B' : targetFixture.teamAName || 'Team A');
            scoreSummary = `${res.teamATotal ?? 0} – ${res.teamBTotal ?? 0}`;
          } else {
            // 1v1v1v1 Top-2 Advance
            winnerSlots = res.rankings.slice(0, 2).map((r) => targetFixture.slotNumbers[r.slotIndex]).filter(Boolean);
            scoreSummary = res.rankings.map((r) => `${r.playerName}: ${r.totalPoints}`).join(' | ');
          }

          let updatedFixtures = trn.fixtures.map((f) =>
            f.fixtureId === targetFixture.fixtureId
              ? {
                  ...f,
                  status: 'completed' as const,
                  linkedMatchId: completedMatch.matchId,
                  winnerSlotNumbers: winnerSlots,
                  winnerLabel,
                  loserLabel,
                  scoreSummary,
                }
              : f
          );

          // Automatic Winner Progression for 2x2 Knockout
          if (is2x2 && targetFixture.feedsIntoFixtureId && winnerSlots.length === 1) {
            const winSlot = winnerSlots[0];
            const pos = targetFixture.feedsIntoPosition || 'A';
            updatedFixtures = updatedFixtures.map((f) => {
              if (f.fixtureId !== targetFixture.feedsIntoFixtureId) return f;
              const currentSlots = [...f.slotNumbers];
              const pNames = [...f.participantNames];
              if (pos === 'A') {
                currentSlots[0] = winSlot;
                pNames[0] = winnerLabel;
                return {
                  ...f,
                  slotNumbers: currentSlots,
                  participantNames: pNames,
                  teamAName: winnerLabel,
                  status: currentSlots.length === 2 && currentSlots[0] && currentSlots[1] ? 'ready' : f.status,
                };
              } else {
                currentSlots[1] = winSlot;
                pNames[1] = winnerLabel;
                return {
                  ...f,
                  slotNumbers: currentSlots,
                  participantNames: pNames,
                  teamBName: winnerLabel,
                  status: currentSlots.length === 2 && currentSlots[0] && currentSlots[1] ? 'ready' : f.status,
                };
              }
            });
          }

          // Automatic Top-2 Progression for Individual Knockout
          if (isIndKo && !targetFixture.isGrandFinale && winnerSlots.length === 2) {
            const mNum = targetFixture.matchNumber;
            const winNames = res.rankings.slice(0, 2).map((r) => r.playerName);
            if (trn.tournamentType === 'individual_knockout_16') {
              if (mNum === 1 || mNum === 2) {
                const sf1 = updatedFixtures.find((f) => f.fixtureId.endsWith('_r2_t1'));
                if (sf1) {
                  const sArr = [...(sf1.slotNumbers || [])];
                  const nArr = [...(sf1.participantNames || ['', '', '', ''])];
                  const offset = mNum === 1 ? 0 : 2;
                  sArr[offset] = winnerSlots[0];
                  sArr[offset + 1] = winnerSlots[1];
                  nArr[offset] = winNames[0];
                  nArr[offset + 1] = winNames[1];
                  updatedFixtures = updatedFixtures.map((f) =>
                    f.fixtureId === sf1.fixtureId ? { ...f, slotNumbers: sArr, participantNames: nArr } : f
                  );
                }
              } else if (mNum === 3 || mNum === 4) {
                const sf2 = updatedFixtures.find((f) => f.fixtureId.endsWith('_r2_t2'));
                if (sf2) {
                  const sArr = [...(sf2.slotNumbers || [])];
                  const nArr = [...(sf2.participantNames || ['', '', '', ''])];
                  const offset = mNum === 3 ? 0 : 2;
                  sArr[offset] = winnerSlots[0];
                  sArr[offset + 1] = winnerSlots[1];
                  nArr[offset] = winNames[0];
                  nArr[offset + 1] = winNames[1];
                  updatedFixtures = updatedFixtures.map((f) =>
                    f.fixtureId === sf2.fixtureId ? { ...f, slotNumbers: sArr, participantNames: nArr } : f
                  );
                }
              } else if (mNum === 5 || mNum === 6) {
                const gf = updatedFixtures.find((f) => f.isGrandFinale);
                if (gf) {
                  const sArr = [...(gf.slotNumbers || [])];
                  const nArr = [...(gf.participantNames || ['', '', '', ''])];
                  const offset = mNum === 5 ? 0 : 2;
                  sArr[offset] = winnerSlots[0];
                  sArr[offset + 1] = winnerSlots[1];
                  nArr[offset] = winNames[0];
                  nArr[offset + 1] = winNames[1];
                  updatedFixtures = updatedFixtures.map((f) =>
                    f.fixtureId === gf.fixtureId ? { ...f, slotNumbers: sArr, participantNames: nArr } : f
                  );
                }
              }
            } else if (trn.tournamentType === 'individual_knockout_8' && (mNum === 1 || mNum === 2)) {
              const gf = updatedFixtures.find((f) => f.isGrandFinale);
              if (gf) {
                const sArr = [...(gf.slotNumbers || [])];
                const nArr = [...(gf.participantNames || ['', '', '', ''])];
                const offset = mNum === 1 ? 0 : 2;
                sArr[offset] = winnerSlots[0];
                sArr[offset + 1] = winnerSlots[1];
                nArr[offset] = winNames[0];
                nArr[offset + 1] = winNames[1];
                updatedFixtures = updatedFixtures.map((f) =>
                  f.fixtureId === gf.fixtureId ? { ...f, slotNumbers: sArr, participantNames: nArr } : f
                );
              }
            }
          }

          let champion = trn.champion;
          let runnerUp = trn.runnerUp;
          let status = trn.status;
          if (targetFixture.isGrandFinale) {
            champion = is2x2 ? winnerLabel : res.rankings[0]?.playerName;
            runnerUp = is2x2 ? loserLabel : res.rankings[1]?.playerName;
            status = 'completed';
          }

          const nextTrn: TournamentRecord = {
            ...trn,
            fixtures: updatedFixtures,
            champion,
            runnerUp,
            status,
            updatedAtIso: new Date().toISOString(),
          };
          if (user) {
            void syncTournamentToFirestore(user, nextTrn).catch(() => {});
          }
          return nextTrn;
        })
      );
    },
    [user]
  );

  const handleUpdateMatch = useCallback(
    (updated: MatchRecord, actionLabel?: string) => {
      const evaluated = evaluateMatchState(updated);
      const nextMatch: MatchRecord = {
        ...updated,
        matchTitle: deriveMatchTitleFromPlayers(updated),
        players: evaluated.players,
        isTieBreakerActive: evaluated.isTieBreakerActive,
        currentStatus: evaluated.isCompleted
          ? 'completed'
          : updated.currentStatus === 'completed'
          ? 'live'
          : updated.currentStatus,
        finalResults: evaluated.isCompleted ? evaluated.finalResults : undefined,
        endTime: evaluated.isCompleted ? updated.endTime || new Date().toISOString() : undefined,
        updatedAtIso: new Date().toISOString(),
      };

      const seq = ++saveSeqRef.current;
      setSaveStatus('saving');

      setMatches((prev) => {
        const exists = prev.some((m) => m.matchId === nextMatch.matchId);
        return exists ? prev.map((m) => (m.matchId === nextMatch.matchId ? nextMatch : m)) : [nextMatch, ...prev];
      });

      if (nextMatch.currentStatus === 'completed') {
        propagateMatchCompletionToTournament(nextMatch);
      }

      if (actionLabel) {
        appendAudit('MATCH_UPDATE', `matches/${nextMatch.matchId}`, `${actionLabel} (${nextMatch.matchTitle})`);
      }

      if (user && (!isUnplayedBlankMatch(nextMatch) || Boolean(nextMatch.tournamentId))) {
        void (async () => {
          try {
            await syncMatchToFirestore(user, nextMatch);
            if (nextMatch.liveShareId) {
              await publishLiveShareSnapshot(user, nextMatch, true).catch(() => {});
            }
            if (saveSeqRef.current === seq) {
              setSaveStatus('saved');
            }
          } catch {
            if (saveSeqRef.current === seq) {
              setSaveStatus('error');
            }
          }
        })();
      } else {
        // Local storage is written synchronously + IndexedDB asynchronously via effect
        queueMicrotask(() => {
          if (saveSeqRef.current === seq) {
            setSaveStatus('saved');
          }
        });
      }
    },
    [appendAudit, propagateMatchCompletionToTournament, user]
  );

  const handleUpdateTournament = useCallback(
    (trn: TournamentRecord) => {
      setTournaments((prev) => prev.map((tItem) => (tItem.tournamentId === trn.tournamentId ? trn : tItem)));
      if (user) {
        void syncTournamentToFirestore(user, trn).catch(() => {});
      }
    },
    [user]
  );

  const handleLaunchFixtureInScoreboard = useCallback(
    (trn: TournamentRecord, fixture: TournamentFixture) => {
      const existing = matches.find(
        (m) => m.tournamentId === trn.tournamentId && m.fixtureId === fixture.fixtureId
      );
      if (existing) {
        setActiveMatchId(existing.matchId);
        setActiveTab('scoreboard');
        return;
      }

      const category: MatchCategory = trn.tournamentType.startsWith('team_knockout')
        ? 'team_knockout'
        : trn.tournamentType.startsWith('rotational_league')
        ? 'rotational_league'
        : 'individual_knockout';

      const newMatch = createFreshMatch(actorUid, category, settings.holdThreshold, {
        tournament: trn,
        fixture,
      });

      setMatches((prev) => [newMatch, ...prev]);
      setActiveMatchId(newMatch.matchId);
      setActiveTab('scoreboard');
      if (user) {
        void syncMatchToFirestore(user, newMatch).catch(() => {});
      }
    },
    [actorUid, matches, settings.holdThreshold, user]
  );

  const handleStartNewMatch = useCallback(
    (category: MatchCategory = 'individual') => {
      const m = createFreshMatch(actorUid, category, settings.holdThreshold);
      setMatches((prev) => [
        m,
        ...prev.filter((old) => !isUnplayedBlankMatch(old) || Boolean(old.tournamentId)),
      ]);
      setActiveMatchId(m.matchId);
      setActiveTab('scoreboard');
    },
    [actorUid, settings.holdThreshold]
  );

  const handleStartFriendly2x2 = useCallback(
    (
      teamAName: string,
      teamBName: string,
      p1: string,
      p2: string,
      p3: string,
      p4: string,
      holdThreshold: 5 | 7 | 10 = settings.holdThreshold
    ) => {
      const m = createFreshMatch(actorUid, 'team_friendly', holdThreshold, {
        teamAName,
        teamBName,
        playerNames: [p1, p3, p2, p4], // P1 & P3 = Team A, P2 & P4 = Team B
      });
      setMatches((prev) => [m, ...prev]);
      setActiveMatchId(m.matchId);
      setActiveTab('scoreboard');
      if (user) {
        void syncMatchToFirestore(user, m).catch(() => {});
      }
    },
    [actorUid, settings.holdThreshold, user]
  );

  const handleStartFriendly1v1v1v1 = useCallback(
    (
      playerNames: [string, string, string, string],
      holdThreshold: 5 | 7 | 10,
      customLabel?: string
    ) => {
      const m = createFreshMatch(actorUid, 'individual', holdThreshold, {
        playerNames,
        scheduleLabel: customLabel || '1v1v1v1 Normal Friendly Match',
      });
      setMatches((prev) => [m, ...prev]);
      setActiveMatchId(m.matchId);
      setActiveTab('scoreboard');
      if (user) {
        void syncMatchToFirestore(user, m).catch(() => {});
      }
    },
    [actorUid, user]
  );

  const handleShareLiveMatch = useCallback(
    async (match: MatchRecord) => {
      const shareId = match.liveShareId || `live_${match.matchId}`;
      const updated = { ...match, liveShareId: shareId };
      setMatches((prev) => prev.map((m) => (m.matchId === match.matchId ? updated : m)));

      if (user) {
        try {
          await publishLiveShareSnapshot(user, updated, true);
        } catch {
          // Local link fallback still works in same session
        }
      }
      const shareOrigin =
        typeof window !== 'undefined' && window.location.origin.startsWith('https://ais-dev-')
          ? window.location.origin.replace('https://ais-dev-', 'https://ais-pre-')
          : window.location.origin;
      const shareUrl = `${shareOrigin}/?live=${shareId}`;
      try {
        await navigator.clipboard.writeText(shareUrl);
        showToast(
          settings.language === 'bn'
            ? `লাইভ দর্শক লিংক কপি হয়েছে: ${shareId}`
            : `Live Spectator link copied! (${shareId})`
        );
      } catch {
        setSpectatorShareId(shareId);
      }
    },
    [settings.language, showToast, user]
  );

  const handleUpdateSettings = useCallback(
    (next: UserSettings) => {
      setSettings(next);
      if (user) {
        void syncSettingsToFirestore(user, next).catch(() => {});
      }
    },
    [user]
  );

  const handleDownloadWorkspaceBackup = useCallback(() => {
    const payload: WorkspaceBackup = {
      version: '2.0',
      exportedAt: new Date().toISOString(),
      matches,
      tournaments,
      auditLogs,
      settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dominos_pittu_backup_${getLocalIsoDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(
      settings.language === 'bn'
        ? 'সম্পূর্ণ ব্যাকআপ (.json) ডাউনলোড হয়েছে'
        : 'Full workspace backup (.json) downloaded'
    );
  }, [auditLogs, matches, settings, showToast, tournaments]);

  const handleDeleteMatch = useCallback(
    (matchId: string) => {
      setMatches((prev) => {
        const remaining = prev.filter((m) => m.matchId !== matchId);
        if (remaining.length === 0) {
          const fresh = createFreshMatch(actorUid, 'individual', settings.holdThreshold);
          setActiveMatchId(fresh.matchId);
          return [fresh];
        }
        if (activeMatchId === matchId) {
          setActiveMatchId(remaining[0].matchId);
        }
        return remaining;
      });
      appendAudit('DELETE_MATCH', `matches/${matchId}`, `Deleted match record ${matchId}`);
      if (user) {
        void deleteMatchFromFirestore(matchId).catch(() => {});
      }
    },
    [activeMatchId, actorUid, appendAudit, settings.holdThreshold, user]
  );

  const handleDeleteTournament = useCallback(
    (tournamentId: string) => {
      setTournaments((prev) =>
        prev.map((trn) =>
          trn.tournamentId === tournamentId ? createTournamentRecord(actorUid, trn.tournamentType) : trn
        )
      );
      appendAudit('RESET_TOURNAMENT', `tournaments/${tournamentId}`, `Reset tournament ${tournamentId}`);
    },
    [actorUid, appendAudit]
  );

  const handleGoogleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast(settings.language === 'bn' ? 'Google সাইন-ইন সম্পন্ন হয়েছে' : 'Signed in with Google');
    } catch {
      showToast(settings.language === 'bn' ? 'সাইন-ইন বাতিল হয়েছে' : 'Google sign-in cancelled');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    showToast(settings.language === 'bn' ? 'সাইন আউট সম্পন্ন' : 'Signed out');
  };

  const activeWallpaper =
    WALLPAPER_OPTIONS.find((w) => w.id === settings.wallpaper) || WALLPAPER_OPTIONS[0];

  const closeMobileMenu = useCallback(() => {
    setMobileMenuOpen(false);
    setMatchMenuOpen(false);
  }, []);

  useEffect(() => {
    if (!desktopMatchMenuOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (desktopMatchMenuRef.current && !desktopMatchMenuRef.current.contains(e.target as Node)) {
        setDesktopMatchMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDesktopMatchMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleOutside, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [desktopMatchMenuOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleOutside = (e: Event) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (mobileBackdropRef.current && mobileBackdropRef.current.contains(target)) {
        return;
      }
      if (mobileMenuRef.current && mobileMenuRef.current.contains(target)) {
        return;
      }
      if (mobileMenuButtonRef.current && mobileMenuButtonRef.current.contains(target)) {
        return;
      }
      closeMobileMenu();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeMobileMenu();
      }
    };
    document.addEventListener('pointerdown', handleOutside, true);
    document.addEventListener('touchstart', handleOutside, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleOutside, true);
      document.removeEventListener('touchstart', handleOutside, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen, closeMobileMenu]);

  // Reset open navigation drawers whenever the app is hidden, minimized, closed, or reopened
  useEffect(() => {
    const resetOpenMenus = () => {
      setMobileMenuOpen(false);
      setMatchMenuOpen(false);
      setDesktopMatchMenuOpen(false);
    };
    const handleVisibilityChange = () => {
      resetOpenMenus();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', resetOpenMenus);
    window.addEventListener('pageshow', resetOpenMenus);
    window.addEventListener('blur', resetOpenMenus);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', resetOpenMenus);
      window.removeEventListener('pageshow', resetOpenMenus);
      window.removeEventListener('blur', resetOpenMenus);
    };
  }, []);

  type NavEntry =
    | {
        kind: 'item';
        id: NavTab;
        label: string;
        icon: React.ComponentType<{ className?: string }>;
      }
    | {
        kind: 'group';
        id: 'match_group';
        label: string;
        icon: React.ComponentType<{ className?: string }>;
        children: {
          id: NavTab;
          label: string;
          icon: React.ComponentType<{ className?: string }>;
        }[];
      };

  const isBn = settings.language === 'bn';
  const navEntries: NavEntry[] = [
    { kind: 'item', id: 'home', label: dict.nav.home, icon: Home },
    { kind: 'item', id: 'scoreboard', label: dict.nav.scoreboard, icon: Play },
    {
      kind: 'group',
      id: 'match_group',
      label: isBn ? 'ম্যাচ' : 'Match',
      icon: Trophy,
      children: [
        {
          id: 'friendly',
          label: isBn ? 'ফ্রেন্ডলি ম্যাচ সেটআপ' : 'Friendly Match Setup',
          icon: Users,
        },
        {
          id: 'team2x2',
          label: isBn ? '২×২ টুর্নামেন্ট' : '2×2 Tournament',
          icon: Trophy,
        },
        {
          id: 'tournament',
          label: isBn ? '1v1v1v1 টুর্নামেন্ট' : '1v1v1v1 Tournament',
          icon: Trophy,
        },
      ],
    },
    { kind: 'item', id: 'standings', label: dict.nav.standings, icon: BarChart3 },
    { kind: 'item', id: 'individual', label: dict.nav.individual, icon: UserIcon },
    { kind: 'item', id: 'results', label: dict.nav.results, icon: Award },
    { kind: 'item', id: 'history', label: dict.nav.history, icon: Archive },
    { kind: 'item', id: 'reports', label: dict.nav.reports, icon: FileSpreadsheet },
  ];

  const trnTeam16 = tournaments.find((x) => x.tournamentType === 'team_knockout_16')!;
  const trnTeam8 = tournaments.find((x) => x.tournamentType === 'team_knockout_8')!;
  const trnLeague16 = tournaments.find((x) => x.tournamentType === 'rotational_league_16')!;
  const trnLeague12 = tournaments.find((x) => x.tournamentType === 'rotational_league_12')!;
  const trnLeague8 = tournaments.find((x) => x.tournamentType === 'rotational_league_8')!;
  const trnInd16 = tournaments.find((x) => x.tournamentType === 'individual_knockout_16')!;
  const trnInd8 = tournaments.find((x) => x.tournamentType === 'individual_knockout_8')!;

  return (
    <div
      className={`min-h-screen w-full max-w-full overflow-x-clip relative flex flex-col bg-sky-50/25 dark:bg-slate-950/65 text-slate-900 dark:text-slate-100 transition-colors ${
        settings.mobileCompactScale ? 'text-[13px]' : ''
      }`}
    >
      {/* Wallpaper Backdrop with Opacity Slider Control (15% - 70%) */}
      <div
        className="fixed inset-0 pointer-events-none z-0 bg-cover bg-center transition-opacity duration-300 no-print"
        style={{
          backgroundImage: `url(${activeWallpaper.src})`,
          opacity: settings.wallpaperOpacity / 100,
        }}
      />
      <div className="fixed inset-0 pointer-events-none z-0 bg-gradient-to-br from-sky-100/15 via-transparent to-purple-100/15 dark:from-slate-950/45 dark:via-slate-950/35 dark:to-indigo-950/45 no-print" />

      {/* Full-viewport backdrop outside header stacking context when mobile menu is open */}
      {mobileMenuOpen && !spectatorShareId && (
        <div
          ref={mobileBackdropRef}
          className="xl:hidden fixed inset-0 z-30 bg-slate-950/30 backdrop-blur-[1px] no-print"
          onClick={(e) => {
            e.stopPropagation();
            closeMobileMenu();
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            e.stopPropagation();
            closeMobileMenu();
          }}
          aria-hidden="true"
        />
      )}

      {/* Permanently Fixed Top Navbar */}
      <header className="fixed top-0 left-0 right-0 z-40 w-full border-b border-sky-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-950/80 glass-panel shadow-sm no-print">
        <div className="relative max-w-[1440px] w-full mx-auto px-2 sm:px-5 h-[2.85rem] sm:h-[3.5rem] flex items-center justify-between gap-2">
          {/* Left: Hamburger Menu Button (Mobile/Tablet) + Brand Logo */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 xl:flex-initial">
            {!spectatorShareId && (
              <button
                ref={mobileMenuButtonRef}
                type="button"
                onClick={() => {
                  setMobileMenuOpen((v) => {
                    if (v) setMatchMenuOpen(false);
                    return !v;
                  });
                }}
                aria-expanded={mobileMenuOpen}
                className="xl:hidden p-1.5 rounded-lg border border-sky-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 text-slate-700 dark:text-slate-200 shrink-0"
                aria-label="Toggle Navigation Menu"
              >
                {mobileMenuOpen ? <X className="w-4 h-4 sm:w-5 sm:h-5" /> : <Menu className="w-4 h-4 sm:w-5 sm:h-5" />}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setSpectatorShareId(null);
                setActiveTab('home');
                closeMobileMenu();
              }}
              className="flex items-center gap-2 text-left min-w-0 flex-1 xl:flex-initial overflow-hidden"
            >
              <BrandLogo size="sm" />
              <div className="leading-tight min-w-0 flex-1">
                <div className="text-xs sm:text-base font-black tracking-tight text-slate-900 dark:text-white truncate">
                  {dict.appName}
                </div>
                <div className="text-[8.5px] sm:text-[10px] font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300 truncate">
                  {dict.appSubtitle}
                </div>
              </div>
            </button>
          </div>

          {/* Desktop Navigation (Single Top Line with Match Dropdown) */}
          {!spectatorShareId && (
            <nav className="hidden xl:flex items-center gap-1">
              {navEntries.map((entry) => {
                if (entry.kind === 'group') {
                  const groupActive = entry.children.some((c) => c.id === activeTab);
                  return (
                    <div key={entry.id} ref={desktopMatchMenuRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setDesktopMatchMenuOpen((v) => !v)}
                        aria-expanded={desktopMatchMenuOpen}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${
                          groupActive
                            ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xs'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-white/75 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span>{entry.label}</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${
                            desktopMatchMenuOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {desktopMatchMenuOpen && (
                        <div className="absolute left-0 top-full mt-1.5 z-50 w-56 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-200 dark:border-slate-700 shadow-xl p-1.5 space-y-1">
                          {entry.children.map((child) => {
                            const ChildIcon = child.icon;
                            const childActive = activeTab === child.id;
                            return (
                              <button
                                key={child.id}
                                type="button"
                                onClick={() => {
                                  setActiveTab(child.id);
                                  setDesktopMatchMenuOpen(false);
                                }}
                                className={`w-full px-3 py-2 rounded-lg text-xs font-bold text-left flex items-center gap-2 transition-colors ${
                                  childActive
                                    ? 'bg-blue-600 text-white shadow-xs'
                                    : 'text-slate-800 dark:text-slate-100 hover:bg-sky-50 dark:hover:bg-slate-800'
                                }`}
                              >
                                <ChildIcon className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{child.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                }

                const active = activeTab === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(entry.id);
                      setDesktopMatchMenuOpen(false);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xs'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-white/75 dark:hover:bg-slate-800'
                    }`}
                  >
                    {entry.label}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Right Utilities (Admin / Auth) */}
          <div className="flex items-center gap-1.5 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setAdminOpen(true)}
                className="px-2 sm:px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {dict.actions.admin}
              </button>
            )}

            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="hidden sm:inline-flex px-2.5 py-1.5 rounded-lg border border-sky-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 items-center gap-1.5 whitespace-nowrap"
                title={user.email || 'Signed in'}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="max-w-[90px] truncate">{user.displayName?.split(' ')[0] || 'Account'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleGoogleSignIn()}
                className="hidden sm:inline-flex px-3 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:opacity-95 text-white text-xs font-bold items-center gap-1.5 whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                {dict.actions.signIn}
              </button>
            )}
          </div>

          {/* Left-Aligned Single-Column Floating Navigation Menu (Mobile/Tablet) */}
          {mobileMenuOpen && !spectatorShareId && (
            <div
              ref={mobileMenuRef}
              className="xl:hidden absolute left-2 top-full mt-1.5 z-50 w-60 max-w-[calc(100vw-1rem)] rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-200/90 dark:border-slate-700 shadow-2xl p-2 space-y-1"
            >
              <div className="flex flex-col gap-0.5">
                {navEntries.map((entry) => {
                  if (entry.kind === 'group') {
                    const groupActive = entry.children.some((c) => c.id === activeTab);
                    const GroupIcon = entry.icon;
                    return (
                      <div key={entry.id} className="space-y-0.5">
                        <button
                          type="button"
                          onClick={() => setMatchMenuOpen((v) => !v)}
                          aria-expanded={matchMenuOpen}
                          className={`w-full px-3 py-2 rounded-xl text-xs font-bold text-left flex items-center justify-between gap-2 transition-colors ${
                            groupActive
                              ? 'bg-blue-600 text-white shadow-xs'
                              : 'text-slate-800 dark:text-slate-100 hover:bg-sky-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <GroupIcon className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{entry.label}</span>
                          </span>
                          {matchMenuOpen ? (
                            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                          )}
                        </button>

                        {matchMenuOpen && (
                          <div className="ml-4 pl-2 border-l-2 border-sky-200 dark:border-slate-700 flex flex-col gap-0.5">
                            {entry.children.map((child) => {
                              const ChildIcon = child.icon;
                              const childActive = activeTab === child.id;
                              return (
                                <button
                                  key={child.id}
                                  type="button"
                                  onClick={() => {
                                    setActiveTab(child.id);
                                    closeMobileMenu();
                                  }}
                                  className={`w-full px-2.5 py-1.5 rounded-lg text-xs font-bold text-left flex items-center gap-2 truncate transition-colors ${
                                    childActive
                                      ? 'bg-sky-100 dark:bg-sky-950/70 text-blue-700 dark:text-sky-300'
                                      : 'text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  <ChildIcon className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">{child.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }

                  const active = activeTab === entry.id;
                  const Icon = entry.icon;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(entry.id);
                        closeMobileMenu();
                      }}
                      className={`w-full px-3 py-2 rounded-xl text-xs font-bold text-left flex items-center gap-2 truncate transition-colors ${
                        active
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-800 dark:text-slate-100 hover:bg-sky-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{entry.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="pt-1.5 mt-1 border-t border-sky-200/70 dark:border-slate-800">
                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      closeMobileMenu();
                      void handleSignOut();
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-1.5 truncate"
                  >
                    <LogOut className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{dict.actions.signOut} ({user.email})</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      closeMobileMenu();
                      void handleGoogleSignIn();
                    }}
                    className="w-full px-3 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    {dict.actions.signIn}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

      </header>

      {/* Main Content (offset cleanly below compact single-row top navbar) */}
      <main className="relative flex-1 max-w-[1440px] w-full min-w-0 mx-auto px-1 sm:px-5 pt-[3.35rem] sm:pt-[4.05rem] pb-2 sm:pb-3.5 overflow-x-clip">
        {installPromptMode && !isInIframe && !isInstalled && !spectatorShareId && (
          <div className="mb-2.5 max-w-[1060px] mx-auto rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white shadow-lg p-3 sm:p-3.5 flex flex-wrap items-center justify-between gap-2.5 no-print">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-black leading-tight truncate">
                  {settings.language === 'bn'
                    ? 'DOMINOS PITTU অ্যাপ মোবাইলে ইনস্টল করুন'
                    : 'Install DOMINOS PITTU on Your Device'}
                </div>
                <div className="text-[11px] text-sky-100 leading-snug">
                  {isInstallable
                    ? settings.language === 'bn'
                      ? 'নিচের বাটনে ১ বার ক্লিক করলেই অ্যাপ ইনস্টল হবে।'
                      : 'Tap the button to install in 1 click.'
                    : isIOS
                    ? settings.language === 'bn'
                      ? 'Safari Share (↑) → "Add to Home Screen" চাপুন।'
                      : 'Tap Safari Share (↑) → "Add to Home Screen".'
                    : settings.language === 'bn'
                    ? 'Chrome মেনু (⋮) → "Install App" বা Edge মেনু (≡) → "Add to phone" ট্যাপ করুন।'
                    : 'Tap Chrome Menu (⋮) → "Install App" or Edge Menu (≡) → "Add to phone".'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {isInstallable ? (
                <button
                  type="button"
                  onClick={async () => {
                    const accepted = await triggerPwaInstall();
                    if (accepted) {
                      setInstallPromptMode(false);
                      window.history.replaceState({}, '', window.location.pathname);
                      showToast(
                        settings.language === 'bn'
                          ? 'DOMINOS PITTU অ্যাপ ইনস্টল সম্পন্ন হয়েছে!'
                          : 'DOMINOS PITTU installed!'
                      );
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white text-blue-700 hover:bg-sky-50 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm"
                >
                  <Download className="w-3.5 h-3.5" />
                  {settings.language === 'bn' ? 'এখনই ইনস্টল করুন' : 'Install Now'}
                </button>
              ) : !isIOS ? (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  {settings.language === 'bn' ? 'রিফ্রেশ করুন' : 'Refresh'}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setInstallPromptMode(false);
                  window.history.replaceState({}, '', window.location.pathname);
                }}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white"
                aria-label="Dismiss install banner"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {spectatorShareId ? (
          <SpectatorLiveView
            language={settings.language}
            shareId={spectatorShareId}
            localFallbackMatch={matches.find(
              (m) => m.liveShareId === spectatorShareId || `live_${m.matchId}` === spectatorShareId
            )}
            onExitSpectator={() => {
              setSpectatorShareId(null);
              if (window.location.search.includes('live=')) {
                window.history.replaceState({}, '', window.location.pathname);
              }
            }}
          />
        ) : activeTab === 'home' ? (
          <HomeDashboard
            language={settings.language}
            theme={settings.theme}
            uiZoom={settings.uiZoom || 100}
            holdThreshold={settings.holdThreshold}
            matches={matches}
            tournaments={tournaments}
            publicShares={publicShares}
            onNavigate={setActiveTab}
            onChangeLanguage={(lang) => handleUpdateSettings({ ...settings, language: lang })}
            onChangeTheme={(theme) => handleUpdateSettings({ ...settings, theme })}
            onChangeZoom={(uiZoom) => handleUpdateSettings({ ...settings, uiZoom })}
            onOpenSettings={() => setSettingsOpen(true)}
            onDownloadWorkspaceBackup={handleDownloadWorkspaceBackup}
            onNotify={showToast}
            onStartNewMatch={() => handleStartNewMatch('individual')}
            onOpenMatchInScoreboard={(id) => {
              setActiveMatchId(id);
              setActiveTab('scoreboard');
            }}
            onWatchSpectatorShare={(shareId) => setSpectatorShareId(shareId)}
            onShareMatch={(m) => void handleShareLiveMatch(m)}
          />
        ) : activeTab === 'scoreboard' ? (
          <MatchScoreboard
            language={settings.language}
            isAdmin={isAdmin}
            actorUid={actorUid}
            actorName={actorName}
            match={activeMatch}
            tournaments={tournaments}
            auditLogs={auditLogs}
            settings={settings}
            saveStatus={saveStatus}
            onNotify={showToast}
            onUpdateMatch={handleUpdateMatch}
            onNewMatch={(cat) => handleStartNewMatch(cat || 'individual')}
            onSelectTournamentFixture={handleLaunchFixtureInScoreboard}
            onShareLive={(m) => void handleShareLiveMatch(m)}
            onSoundTileTap={() => playTileClack(settings.sound, settings.vibration)}
            onSoundRoundCommit={() => playPointChime(settings.sound, settings.vibration)}
            onSoundMit={() => playMitFanfare(settings.sound, settings.vibration)}
            onSoundVictory={() => playVictoryFanfare(settings.sound, settings.vibration)}
          />
        ) : activeTab === 'friendly' ? (
          <FriendlyIndividualModule
            language={settings.language}
            initialOnlineRoomCode={initialOnlineRoomCode}
            user={user}
            defaultHoldThreshold={settings.holdThreshold}
            matches={matches}
            onStartFriendlyIndividual={handleStartFriendly1v1v1v1}
            onStartFriendly2x2={handleStartFriendly2x2}
            onOpenMatchInScoreboard={(id) => {
              setActiveMatchId(id);
              setActiveTab('scoreboard');
            }}
            onRequestGoogleSignIn={handleGoogleSignIn}
            onSaveCompletedOnlineMatch={(syncedOnlineMatch) => {
              const latestRound = syncedOnlineMatch.rounds[syncedOnlineMatch.rounds.length - 1];
              const actionTag =
                syncedOnlineMatch.currentStatus === 'completed'
                  ? 'ONLINE_MATCH_COMPLETED'
                  : latestRound?.roundEvent === 'four_doubles'
                  ? 'ONLINE_FOUR_DOUBLES_VOID'
                  : 'ONLINE_ROUND_SAVED';
              handleUpdateMatch(syncedOnlineMatch, actionTag);
            }}
            onNotify={showToast}
            onTileTapSound={() => playTileClack(settings.sound, settings.vibration)}
            onRoundEndSound={() => playPointChime(settings.sound, settings.vibration)}
            onVictorySound={() => playVictoryFanfare(settings.sound, settings.vibration)}
          />
        ) : activeTab === 'team2x2' ? (
          <Team2x2Module
            language={settings.language}
            isAdmin={isAdmin}
            adminUpiId={settings.adminUpiId}
            tournament16={trnTeam16}
            tournament8={trnTeam8}
            matches={matches}
            onUpdateTournament={handleUpdateTournament}
            onLaunchFixtureInScoreboard={handleLaunchFixtureInScoreboard}
            onWriteAudit={appendAudit}
          />
        ) : activeTab === 'tournament' ? (
          <TournamentHubModule
            language={settings.language}
            isAdmin={isAdmin}
            adminUpiId={settings.adminUpiId}
            league16={trnLeague16}
            league12={trnLeague12}
            league8={trnLeague8}
            indKo16={trnInd16}
            indKo8={trnInd8}
            matches={matches}
            onUpdateTournament={handleUpdateTournament}
            onLaunchFixtureInScoreboard={handleLaunchFixtureInScoreboard}
          />
        ) : activeTab === 'standings' ? (
          <StandingsModule
            language={settings.language}
            matches={matches}
            tournaments={tournaments}
            onInspectPlayer={(pName) => {
              setInspectPlayerName(pName);
              setActiveTab('individual');
            }}
          />
        ) : activeTab === 'individual' ? (
          <IndividualProfileModule
            language={settings.language}
            matches={matches}
            initialSelectedPlayer={inspectPlayerName}
          />
        ) : activeTab === 'results' ? (
          <ResultsAndArchiveModule
            language={settings.language}
            mode="results"
            isAdmin={isAdmin}
            matches={matches}
            tournaments={tournaments}
            auditLogs={auditLogs}
            settings={settings}
            onOpenMatchInScoreboard={(id) => {
              setActiveMatchId(id);
              setActiveTab('scoreboard');
            }}
            onDeleteMatch={handleDeleteMatch}
            onDeleteTournament={handleDeleteTournament}
          />
        ) : activeTab === 'history' ? (
          <ResultsAndArchiveModule
            language={settings.language}
            mode="history"
            isAdmin={isAdmin}
            matches={matches}
            tournaments={tournaments}
            auditLogs={auditLogs}
            settings={settings}
            onOpenMatchInScoreboard={(id) => {
              setActiveMatchId(id);
              setActiveTab('scoreboard');
            }}
            onDeleteMatch={handleDeleteMatch}
            onDeleteTournament={handleDeleteTournament}
          />
        ) : (
          <ReportsHubModule
            language={settings.language}
            matches={matches}
            tournaments={tournaments}
            auditLogs={auditLogs}
          />
        )}
      </main>

      <CreatorFooter />

      <SettingsModal
        isOpen={settingsOpen}
        isAdmin={isAdmin}
        settings={settings}
        matches={matches}
        tournaments={tournaments}
        auditLogs={auditLogs}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onTestSound={() => playMitFanfare(settings.sound, settings.vibration)}
        onRestoreBackup={(backup: WorkspaceBackup) => {
          setTournaments(backup.tournaments);
          setMatches(backup.matches);
          setAuditLogs(backup.auditLogs || []);
          if (backup.settings) setSettings(backup.settings);
          if (backup.matches[0]) setActiveMatchId(backup.matches[0].matchId);
          showToast(settings.language === 'bn' ? 'ব্যাকআপ রিস্টোর হয়েছে' : 'Workspace backup restored');
        }}
        onFactoryReset={() => {
          void clearWorkspaceFromLocal(workspaceKey);
          if (user) {
            void wipeUserCloudData(user);
          }
          const freshTrns = createInitialTournaments(actorUid);
          const freshMatch = createFreshMatch(actorUid, 'individual', DEFAULT_SETTINGS.holdThreshold);
          setTournaments(freshTrns);
          setMatches([freshMatch]);
          setActiveMatchId(freshMatch.matchId);
          setAuditLogs([]);
          setActiveTab('home');
          showToast(settings.language === 'bn' ? 'রিসেট সম্পন্ন' : 'Workspace reset complete');
        }}
      />

      <AdminDashboardModal
        isOpen={adminOpen}
        language={settings.language}
        adminEmail={user?.email || 'Admin'}
        matches={matches}
        tournaments={tournaments}
        auditLogs={auditLogs}
        onClose={() => setAdminOpen(false)}
        onUpdateTournament={handleUpdateTournament}
        onWriteAudit={appendAudit}
      />

      {/* Non-intrusive Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-4 left-3 right-3 sm:left-auto sm:right-6 sm:bottom-6 z-50 px-4 py-3 rounded-xl glass-pastel-emerald border border-emerald-300/80 dark:bg-slate-900 dark:border-slate-700 text-slate-900 dark:text-white shadow-2xl text-xs font-semibold flex items-center gap-2 no-print">
          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="truncate">{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
