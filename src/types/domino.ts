export type Language = 'en' | 'bn';
export type ThemeMode = 'light' | 'dark';
export type WallpaperId = 'green_felt' | 'wooden_table' | 'black_cascading' | 'blue_tiles';

export type NavTab =
  | 'home'
  | 'scoreboard'
  | 'friendly'
  | 'team2x2'
  | 'tournament'
  | 'standings'
  | 'individual'
  | 'results'
  | 'history'
  | 'reports';

export type MatchCategory =
  | 'individual'
  | 'rotational_league'
  | 'individual_knockout'
  | 'team_friendly'
  | 'team_knockout';

export type MatchStatus =
  | 'scheduled'
  | 'ready'
  | 'live'
  | 'completed'
  | 'postponed'
  | 'cancelled';

export type RoundEventType =
  | 'normal'
  | 'mit'
  | 'hold'
  | 'void'
  | 'four_doubles'
  | 'correction';

export interface DominoTile {
  id: string; // e.g., "0-0" .. "6-6"
  a: number;
  b: number;
  value: number;
  isDouble: boolean;
}

export interface PlayerMatchEntry {
  slotIndex: 0 | 1 | 2 | 3;
  playerId: string;
  playerName: string;
  groupName?: string;
  teamId?: string;
  teamName?: string;
  startCount: number;
  mitCount: number;
  holdCount: number;
  totalPoints: number;
  rank: number;
  rankingPoints: number;
  isOut: boolean;
}

export interface RoundCell {
  points: number;
  selectedTiles: string[];
  eventType: RoundEventType;
  isStarter: boolean;
  isBlocker?: boolean;
  isEntered?: boolean;
}

export type RoundFinalStatus =
  | 'completed_normal'
  | 'ended_by_mit'
  | 'ended_by_hold'
  | 'void';

export interface RoundTileAssignment {
  tileId: string;
  slotIndex: 0 | 1 | 2 | 3;
  playerName: string;
}

export interface MatchRound {
  roundNumber: number;
  starterIndex: 0 | 1 | 2 | 3;
  blockerIndex?: 0 | 1 | 2 | 3 | null;
  mitPlayerIndex?: 0 | 1 | 2 | 3 | null;
  roundEvent: RoundEventType;
  finalStatus?: RoundFinalStatus;
  tileAssignments?: RoundTileAssignment[];
  isTieBreaker: boolean;
  cells: [RoundCell, RoundCell, RoundCell, RoundCell];
  timestamp: string;
}

export interface ScoreCorrectionAudit {
  auditId: string;
  timestamp: string;
  actorUid: string;
  actorName: string;
  roundNumber: number;
  playerSlot: 0 | 1 | 2 | 3;
  playerName: string;
  oldPoints: number;
  newPoints: number;
  reason: string;
}

export interface MatchFinalResults {
  winnerIds: string[];
  winnerNames: string[];
  loserIds: string[];
  loserNames: string[];
  winningTeam?: 'Team A' | 'Team B';
  winningTeamName?: string;
  losingTeamName?: string;
  teamATotal?: number;
  teamBTotal?: number;
  tieBreakerRoundsPlayed: number;
  isJointThird: boolean;
  completedAt: string;
  rankings: {
    slotIndex: 0 | 1 | 2 | 3;
    playerId: string;
    playerName: string;
    totalPoints: number;
    rankingPoints: number;
    rank: number;
    mitCount: number;
    holdCount: number;
    startCount: number;
    teamName?: string;
  }[];
}

export interface MatchRecord {
  matchId: string;
  userId: string;
  matchType: MatchCategory;
  matchDate: string; // YYYY-MM-DD or DD.MM.YYYY
  dateManuallyEdited?: boolean;
  matchTitle: string;
  scheduleLabel: string;
  tournamentId?: string;
  tournamentName?: string;
  tournamentType?: TournamentType;
  stageLabel?: string;
  fixtureId?: string;
  isGrandFinale: boolean;
  targetPoints: number;
  holdThreshold: 5 | 7 | 10;
  currentStatus: MatchStatus;
  players: [PlayerMatchEntry, PlayerMatchEntry, PlayerMatchEntry, PlayerMatchEntry];
  rounds: MatchRound[];
  draftCells: [RoundCell, RoundCell, RoundCell, RoundCell];
  currentStarterIndex: 0 | 1 | 2 | 3;
  awaitingNextStart?: boolean;
  isTieBreakerActive: boolean;
  viewerCount: number;
  liveShareId?: string;
  corrections: ScoreCorrectionAudit[];
  finalResults?: MatchFinalResults;
  startTime: string;
  endTime?: string;
  updatedAtIso: string;
}

export type TournamentType =
  | 'team_knockout_16'
  | 'team_knockout_8'
  | 'rotational_league_16'
  | 'rotational_league_12'
  | 'rotational_league_8'
  | 'individual_knockout_16'
  | 'individual_knockout_8';

export type PaymentStatus = 'Unpaid' | 'Pending' | 'Paid' | 'Rejected';

export interface TournamentSlot {
  slotNumber: number; // 1..16
  registrationId: string;
  teamId?: string;
  teamName: string;
  player1Id: string;
  player1Name: string;
  player1Contact?: string;
  player2Id?: string;
  player2Name?: string;
  player2Contact?: string;
  captain?: string;
  groupName?: 'GA' | 'GB' | 'GC' | 'GD';
  registrationStatus: 'pending' | 'approved' | 'rejected';
  feeAmount: number;
  upiTransactionId?: string;
  paymentScreenshot?: string;
  paymentStatus: PaymentStatus;
  verifiedBy?: string;
  verifiedAt?: string;
}

export interface TournamentFixture {
  fixtureId: string;
  matchNumber: number; // 1..15, etc.
  roundNumber: number; // 1..4
  roundName: string; // Pre-Quarter Final, Quarter Final, Semi Final, Grand Final, Stage 1 Block 1 Table 1
  stageNumber?: number;
  blockNumber?: number;
  tableNumber?: number;
  slotNumbers: number[]; // 2 slots for 2x2 knockout, 4 slots for 1v1v1v1
  participantNames: string[];
  teamAName?: string;
  teamBName?: string;
  matchDate: string;
  matchTime: string;
  matchOrder: number;
  status: MatchStatus;
  linkedMatchId?: string;
  winnerSlotNumbers?: number[];
  winnerLabel?: string;
  loserLabel?: string;
  scoreSummary?: string;
  isGrandFinale?: boolean;
  feedsIntoFixtureId?: string;
  feedsIntoPosition?: 'A' | 'B';
}

export type TfrFormulaMode = 'ranking_avg' | 'win_plus_diff' | 'net_penalty_ratio';

export interface TournamentRulesConfig {
  tfrFormula: TfrFormulaMode;
  stageFixtureOverrideCount?: number;
  prizeChampion: string;
  prizeRunnerUp: string;
  prizeThird?: string;
  entryFee: number;
}

export interface TournamentRecord {
  tournamentId: string;
  userId: string;
  tournamentName: string;
  tournamentType: TournamentType;
  totalTeams: number;
  totalPlayers: number;
  status: 'registration' | 'locked' | 'active' | 'completed';
  registrationOpen: boolean;
  rosterLocked: boolean;
  grandFinalTarget: number;
  currentStage: number;
  slots: TournamentSlot[];
  fixtures: TournamentFixture[];
  activeSlotNumbersStage1: number[];
  activeSlotNumbersStage2: number[];
  activeSlotNumbersStage3: number[];
  finalistSlotNumbers: number[];
  rulesConfig: TournamentRulesConfig;
  champion?: string;
  runnerUp?: string;
  startDate: string;
  endDate?: string;
  updatedAtIso: string;
}

export interface PlayerCareerRecord {
  playerId: string;
  playerName: string;
  totalMatches: number;
  totalWins: number;
  totalLosses: number;
  winPercentage: number;
  averageScore: number;
  bestScore: number | null;
  totalPenaltyPoints: number;
  rankingPoints: number;
  totalMit: number;
  totalHold: number;
  totalStarts: number;
  tournamentsParticipated: number;
  last5Form: ('W' | 'L')[];
  formatBreakdown: {
    f16: { matches: number; wins: number; avgScore: number; rankingPoints: number };
    f12: { matches: number; wins: number; avgScore: number; rankingPoints: number };
    f8: { matches: number; wins: number; avgScore: number; rankingPoints: number };
    f4: { matches: number; wins: number; avgScore: number; rankingPoints: number };
  };
}

export interface SoundSettings {
  masterEnabled: boolean;
  volume: number; // 0..100
  tileClack: boolean;
  pointChime: boolean;
  mitFanfare: boolean;
  victoryFanfare: boolean;
}

export interface UserSettings {
  userId: string;
  language: Language;
  theme: ThemeMode;
  wallpaper: WallpaperId;
  wallpaperOpacity: number; // 15..70
  uiZoom: number; // 75..125
  mobileCompactScale: boolean;
  sound: SoundSettings;
  vibration: boolean;
  defaultTargetPoint: number; // locked 100 for standard matches per Part 24.2
  grandFinalTargetPoint: number; // 50 | 100 | 125 | 150 | 200 | custom
  holdThreshold: 5 | 7 | 10; // default 7
  clockwiseStarterRotation: boolean;
  adminUpiId: string;
  spectatorApprovalRequired: boolean;
}

export interface LiveShareSnapshot {
  shareId: string;
  ownerId: string;
  matchId: string;
  matchTitle: string;
  matchType: MatchCategory;
  roundNumber: number;
  status: 'live' | 'completed';
  isPublic: boolean;
  viewerCount: number;
  players: {
    slotIndex: number;
    playerName: string;
    totalPoints: number;
    rank: number;
    mitCount: number;
    holdCount: number;
    startCount: number;
    isCurrentStarter: boolean;
    teamName?: string;
    lastRoundEvent?: RoundEventType;
  }[];
  updatedAtIso: string;
}

export interface AuditLogEntry {
  auditId: string;
  userId: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetPath: string;
  summary: string;
  timestamp: string;
}

export interface WorkspaceBackup {
  version: string;
  exportedAt: string;
  matches: MatchRecord[];
  tournaments: TournamentRecord[];
  auditLogs: AuditLogEntry[];
  settings: UserSettings;
}

export type OnlineRoomStatus = 'waiting' | 'checking_doubles' | 'playing' | 'round_end' | 'completed';

export type OnlineRoomLastEvent =
  | 'waiting'
  | 'dealt'
  | 'play'
  | 'pass'
  | 'mit'
  | 'hold'
  | 'void'
  | 'four_doubles'
  | 'four_doubles_ignore'
  | 'match_complete';

export interface OnlineRoomSeat {
  slotIndex: 0 | 1 | 2 | 3;
  uid: string;
  name: string;
  photoURL?: string;
  isReady: boolean;
  tileCount: number;
  totalPoints: number;
  startCount: number;
  mitCount: number;
  holdCount: number;
  lastAction?: string;
}

export interface BoardDominoPlacement {
  tileId: string;
  a: number;
  b: number;
  leftFace: number;
  rightFace: number;
  playedBySlot: 0 | 1 | 2 | 3;
  isDouble: boolean;
}

export interface OnlinePendingOutcome {
  type: 'mit' | 'block' | 'four_doubles';
  actorSlot: 0 | 1 | 2 | 3;
  settled: boolean;
}

export interface OnlineRoomRoundSummary {
  roundNumber: number;
  starterSlot: 0 | 1 | 2 | 3;
  dealerSlot?: 0 | 1 | 2 | 3;
  roundEvent: 'mit' | 'hold' | 'void' | 'four_doubles';
  blockerSlot?: 0 | 1 | 2 | 3 | null;
  mitSlot?: 0 | 1 | 2 | 3 | null;
  pointsPerSlot: [number, number, number, number];
  leftoverTilesPerSlot: [string[], string[], string[], string[]];
  fourDoublesIgnoredUids?: string[];
  fourDoublesIgnoredNames?: string[];
  isTieBreaker: boolean;
}

export interface OnlineRoomRecord {
  roomId: string;
  hostUid: string;
  dealerUid: string;
  dealerSlot: 0 | 1 | 2 | 3;
  roomTitle: string;
  status: OnlineRoomStatus;
  holdThreshold: 5 | 7 | 10;
  targetPoints: number;
  roundNumber: number;
  starterSlot: 0 | 1 | 2 | 3;
  turnSlot: 0 | 1 | 2 | 3;
  consecutivePasses: number;
  leftEnd: number | null;
  rightEnd: number | null;
  lastPlayedBySlot: 0 | 1 | 2 | 3 | null;
  boardTiles: BoardDominoPlacement[];
  seats: OnlineRoomSeat[];
  participantUids: string[];
  pendingFourDoublesCount: number;
  fourDoublesIgnoredUids: string[];
  fourDoublesIgnoredNames?: string[];
  lastEvent: OnlineRoomLastEvent;
  lastEventText: string;
  pendingOutcome?: OnlinePendingOutcome | null;
  revealedHands?: Record<string, string[]>;
  roundHistory: OnlineRoomRoundSummary[];
  winnerNames?: string[];
  isTieBreakerActive?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OnlinePrivateHand {
  roomId: string;
  uid: string;
  slotIndex: 0 | 1 | 2 | 3;
  roundNumber: number;
  tiles: string[];
  hasFourDoubles: boolean;
  fourDoublesDecision: 'none' | 'pending' | 'void' | 'ignore';
  updatedAt?: unknown;
}

export interface WebRtcSignalDoc {
  signalId: string;
  roomId: string;
  fromUid: string;
  toUid: string;
  type: 'offer' | 'answer' | 'ice' | 'ping';
  signalData: Record<string, unknown>;
  createdAt?: unknown;
}

