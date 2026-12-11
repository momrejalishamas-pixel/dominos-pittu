import {
  MatchRecord,
  TfrFormulaMode,
  TournamentFixture,
  TournamentRecord,
  TournamentSlot,
  TournamentType,
} from '../types/domino';

export function getTournamentDefaults(type: TournamentType): {
  totalTeams: number;
  totalPlayers: number;
  defaultName: string;
} {
  switch (type) {
    case 'team_knockout_16':
      return { totalTeams: 16, totalPlayers: 32, defaultName: '2×2 KO · 16 Teams' };
    case 'team_knockout_8':
      return { totalTeams: 8, totalPlayers: 16, defaultName: '2×2 KO · 8 Teams' };
    case 'rotational_league_16':
      return { totalTeams: 16, totalPlayers: 16, defaultName: 'Mix League · 16P' };
    case 'rotational_league_12':
      return { totalTeams: 12, totalPlayers: 12, defaultName: 'Mix League · 12P' };
    case 'rotational_league_8':
      return { totalTeams: 8, totalPlayers: 8, defaultName: 'Mix League · 8P' };
    case 'individual_knockout_16':
      return { totalTeams: 16, totalPlayers: 16, defaultName: '1v1v1v1 KO · 16P' };
    case 'individual_knockout_8':
      return { totalTeams: 8, totalPlayers: 8, defaultName: '1v1v1v1 KO · 8P' };
  }
}

const LEGACY_TOURNAMENT_LABEL_MAP: Record<string, { label: string; subtitle: string; badge: string }> = {
  '2×2 Team Knockout — 16 Teams': {
    label: '2×2 Team KO · 16 Teams',
    subtitle: '2×2 Partnership Knockout',
    badge: '16T',
  },
  '2×2 Team Knockout — 8 Teams': {
    label: '2×2 Team KO · 8 Teams',
    subtitle: '2×2 Partnership Knockout',
    badge: '8T',
  },
  'Rotational Mix League — 16 Teams': {
    label: 'Mix League · 16 Players',
    subtitle: 'Rotational League',
    badge: '16P',
  },
  'Rotational Mix League — 12 Teams': {
    label: 'Mix League · 12 Players',
    subtitle: 'Rotational League',
    badge: '12P',
  },
  'Rotational Mix League — 8 Teams': {
    label: 'Mix League · 8 Players',
    subtitle: 'Rotational League',
    badge: '8P',
  },
  '1v1v1v1 Individual Knockout — 16 Players': {
    label: '1v1v1v1 KO · 16 Players',
    subtitle: 'Individual Knockout',
    badge: '16P',
  },
  '1v1v1v1 Individual Knockout — 8 Players': {
    label: '1v1v1v1 KO · 8 Players',
    subtitle: 'Individual Knockout',
    badge: '8P',
  },
};

export function formatCompactTournamentOption(trn: TournamentRecord): {
  label: string;
  subtitle: string;
  badge: string;
} {
  const mapped = LEGACY_TOURNAMENT_LABEL_MAP[trn.tournamentName];
  if (mapped) return mapped;

  const isTeam = trn.tournamentType.startsWith('team_');
  const badge = `${trn.totalTeams}${isTeam ? 'T' : 'P'}`;
  const subtitle = trn.tournamentType.startsWith('rotational_league')
    ? 'Rotational League'
    : isTeam
    ? '2×2 Team Knockout'
    : '1v1v1v1 Knockout';
  return {
    label: trn.tournamentName,
    subtitle,
    badge,
  };
}

export function assignGroupForSlot(slotNumber: number, size: number): 'GA' | 'GB' | 'GC' | 'GD' {
  const perGroup = size / 4;
  if (slotNumber <= perGroup) return 'GA';
  if (slotNumber <= perGroup * 2) return 'GB';
  if (slotNumber <= perGroup * 3) return 'GC';
  return 'GD';
}

export function createInitialSlots(
  type: TournamentType,
  feeAmount = 500
): TournamentSlot[] {
  const { totalTeams } = getTournamentDefaults(type);
  const is2x2 = type.startsWith('team_knockout');
  const isLeague = type.startsWith('rotational_league');

  return Array.from({ length: totalTeams }, (_, idx) => {
    const slotNumber = idx + 1;
    const padded = String(slotNumber).padStart(2, '0');
    return {
      slotNumber,
      registrationId: `reg_${type}_${padded}`,
      teamId: is2x2 ? `team_${type}_${padded}` : undefined,
      teamName: is2x2 ? `Team ${padded}` : `Player ${slotNumber}`,
      player1Id: `p_${type}_${padded}_1`,
      player1Name: is2x2 ? '' : `Player ${slotNumber}`,
      player2Id: is2x2 ? `p_${type}_${padded}_2` : undefined,
      player2Name: is2x2 ? '' : undefined,
      captain: '',
      groupName: isLeague ? assignGroupForSlot(slotNumber, totalTeams) : undefined,
      registrationStatus: is2x2 ? 'pending' : 'approved',
      feeAmount,
      paymentStatus: 'Unpaid',
    };
  });
}

/**
 * Generates exact 2x2 Knockout Fixtures (No Bye System: 15 matches for 16 Teams, 7 matches for 8 Teams)
 * matching Part 8.5, 8.9, 8.10, and 8.13.
 */
export function generateTeamKnockoutFixtures(
  tournamentId: string,
  size: 16 | 8,
  slots: TournamentSlot[],
  matchDate: string
): TournamentFixture[] {
  const slotName = (slotNum: number) => {
    const s = slots.find((item) => item.slotNumber === slotNum);
    return s?.teamName || `Team ${String(slotNum).padStart(2, '0')}`;
  };

  const fixtures: TournamentFixture[] = [];

  if (size === 16) {
    // Round 1: Pre-Quarter Final (Matches 1..8)
    for (let i = 0; i < 8; i++) {
      const sA = i * 2 + 1;
      const sB = i * 2 + 2;
      const mNum = i + 1;
      const qfNum = 9 + Math.floor(i / 2);
      fixtures.push({
        fixtureId: `${tournamentId}_m${String(mNum).padStart(2, '0')}`,
        matchNumber: mNum,
        roundNumber: 1,
        roundName: 'Pre-Quarter Final',
        slotNumbers: [sA, sB],
        participantNames: [slotName(sA), slotName(sB)],
        teamAName: slotName(sA),
        teamBName: slotName(sB),
        matchDate,
        matchTime: '10:00 AM',
        matchOrder: mNum,
        status: 'scheduled',
        feedsIntoFixtureId: `${tournamentId}_m${String(qfNum).padStart(2, '0')}`,
        feedsIntoPosition: i % 2 === 0 ? 'A' : 'B',
      });
    }
    // Round 2: Quarter Final (Matches 9..12)
    for (let i = 0; i < 4; i++) {
      const mNum = 9 + i;
      const sfNum = 13 + Math.floor(i / 2);
      const src1 = i * 2 + 1;
      const src2 = i * 2 + 2;
      fixtures.push({
        fixtureId: `${tournamentId}_m${String(mNum).padStart(2, '0')}`,
        matchNumber: mNum,
        roundNumber: 2,
        roundName: 'Quarter Final',
        slotNumbers: [],
        participantNames: [`Winner Match ${String(src1).padStart(2, '0')}`, `Winner Match ${String(src2).padStart(2, '0')}`],
        teamAName: `Winner Match ${String(src1).padStart(2, '0')}`,
        teamBName: `Winner Match ${String(src2).padStart(2, '0')}`,
        matchDate,
        matchTime: '02:00 PM',
        matchOrder: mNum,
        status: 'scheduled',
        feedsIntoFixtureId: `${tournamentId}_m${String(sfNum).padStart(2, '0')}`,
        feedsIntoPosition: i % 2 === 0 ? 'A' : 'B',
      });
    }
    // Round 3: Semi Final (Matches 13..14)
    for (let i = 0; i < 2; i++) {
      const mNum = 13 + i;
      const src1 = 9 + i * 2;
      const src2 = 10 + i * 2;
      fixtures.push({
        fixtureId: `${tournamentId}_m${String(mNum).padStart(2, '0')}`,
        matchNumber: mNum,
        roundNumber: 3,
        roundName: 'Semi Final',
        slotNumbers: [],
        participantNames: [`Winner Match ${String(src1).padStart(2, '0')}`, `Winner Match ${String(src2).padStart(2, '0')}`],
        teamAName: `Winner Match ${String(src1).padStart(2, '0')}`,
        teamBName: `Winner Match ${String(src2).padStart(2, '0')}`,
        matchDate,
        matchTime: '05:00 PM',
        matchOrder: mNum,
        status: 'scheduled',
        feedsIntoFixtureId: `${tournamentId}_m15`,
        feedsIntoPosition: i === 0 ? 'A' : 'B',
      });
    }
    // Round 4: Grand Final (Match 15)
    fixtures.push({
      fixtureId: `${tournamentId}_m15`,
      matchNumber: 15,
      roundNumber: 4,
      roundName: 'Grand Final',
      slotNumbers: [],
      participantNames: ['Winner Match 13', 'Winner Match 14'],
      teamAName: 'Winner Match 13',
      teamBName: 'Winner Match 14',
      matchDate,
      matchTime: '08:00 PM',
      matchOrder: 15,
      status: 'scheduled',
      isGrandFinale: true,
    });
  } else {
    // 8 Teams Knockout: Quarter Final (1..4) -> Semi Final (5..6) -> Grand Final (7)
    for (let i = 0; i < 4; i++) {
      const sA = i * 2 + 1;
      const sB = i * 2 + 2;
      const mNum = i + 1;
      const sfNum = 5 + Math.floor(i / 2);
      fixtures.push({
        fixtureId: `${tournamentId}_m${String(mNum).padStart(2, '0')}`,
        matchNumber: mNum,
        roundNumber: 1,
        roundName: 'Quarter Final',
        slotNumbers: [sA, sB],
        participantNames: [slotName(sA), slotName(sB)],
        teamAName: slotName(sA),
        teamBName: slotName(sB),
        matchDate,
        matchTime: '11:00 AM',
        matchOrder: mNum,
        status: 'scheduled',
        feedsIntoFixtureId: `${tournamentId}_m${String(sfNum).padStart(2, '0')}`,
        feedsIntoPosition: i % 2 === 0 ? 'A' : 'B',
      });
    }
    for (let i = 0; i < 2; i++) {
      const mNum = 5 + i;
      const src1 = i * 2 + 1;
      const src2 = i * 2 + 2;
      fixtures.push({
        fixtureId: `${tournamentId}_m${String(mNum).padStart(2, '0')}`,
        matchNumber: mNum,
        roundNumber: 2,
        roundName: 'Semi Final',
        slotNumbers: [],
        participantNames: [`Winner Match ${String(src1).padStart(2, '0')}`, `Winner Match ${String(src2).padStart(2, '0')}`],
        teamAName: `Winner Match ${String(src1).padStart(2, '0')}`,
        teamBName: `Winner Match ${String(src2).padStart(2, '0')}`,
        matchDate,
        matchTime: '03:00 PM',
        matchOrder: mNum,
        status: 'scheduled',
        feedsIntoFixtureId: `${tournamentId}_m07`,
        feedsIntoPosition: i === 0 ? 'A' : 'B',
      });
    }
    fixtures.push({
      fixtureId: `${tournamentId}_m07`,
      matchNumber: 7,
      roundNumber: 3,
      roundName: 'Grand Final',
      slotNumbers: [],
      participantNames: ['Winner Match 05', 'Winner Match 06'],
      teamAName: 'Winner Match 05',
      teamBName: 'Winner Match 06',
      matchDate,
      matchTime: '07:00 PM',
      matchOrder: 7,
      status: 'scheduled',
      isGrandFinale: true,
    });
  }

  return fixtures;
}

/**
 * Generates Rotational Mix Matrix Tables strictly matching the user's screenshots:
 * - 16 Teams: 4 Round Blocks x 16 Tables (4 Groups x 4)
 * - 12 Teams: 3 Round Blocks x 12 Tables (4 Groups x 3)
 * - 8 Teams: 2 Round Blocks x 8 Tables (4 Groups x 2)
 */
export function generateRotationalMixStageFixtures(
  tournamentId: string,
  stageNumber: number,
  activeSlots: number[],
  slots: TournamentSlot[],
  matchDate: string
): TournamentFixture[] {
  const N = activeSlots.length; // 16, 12, or 8
  if (N !== 16 && N !== 12 && N !== 8) return [];

  const k = N / 4; // 4, 3, or 2 per group
  const ga = activeSlots.slice(0, k);
  const gb = activeSlots.slice(k, k * 2);
  const gc = activeSlots.slice(k * 2, k * 3);
  const gd = activeSlots.slice(k * 3, k * 4);
  const groups = [ga, gb, gc, gd];

  const getName = (sNum: number) => {
    const s = slots.find((x) => x.slotNumber === sNum);
    return s?.player1Name || s?.teamName || `Player ${sNum}`;
  };

  const fixtures: TournamentFixture[] = [];
  let matchCounter = 1;

  for (let block = 1; block <= k; block++) {
    for (let gIdx = 0; gIdx < 4; gIdx++) {
      const leadPlayer = groups[gIdx][block - 1];
      const otherGroups = [0, 1, 2, 3].filter((g) => g !== gIdx);

      for (let col = 0; col < k; col++) {
        const tableSlots = [
          leadPlayer,
          groups[otherGroups[0]][col],
          groups[otherGroups[1]][col],
          groups[otherGroups[2]][col],
        ];
        const tableNumber = gIdx * k + col + 1;
        fixtures.push({
          fixtureId: `${tournamentId}_s${stageNumber}_b${block}_t${tableNumber}`,
          matchNumber: matchCounter++,
          roundNumber: stageNumber,
          stageNumber,
          blockNumber: block,
          tableNumber,
          roundName: `Stage ${stageNumber} (${N} Teams) · Block ${block} · Table ${tableNumber}`,
          slotNumbers: tableSlots,
          participantNames: tableSlots.map(getName),
          matchDate,
          matchTime: 'League Session',
          matchOrder: matchCounter - 1,
          status: 'scheduled',
        });
      }
    }
  }

  return fixtures;
}

/**
 * Generates 1v1v1v1 Individual Knockout Fixtures (Part 10: 16 Players or 8 Players, No Bye)
 */
export function generateIndividualKnockoutFixtures(
  tournamentId: string,
  size: 16 | 8,
  slots: TournamentSlot[],
  matchDate: string
): TournamentFixture[] {
  const getName = (sNum: number) => {
    const s = slots.find((x) => x.slotNumber === sNum);
    return s?.player1Name || s?.teamName || `Player ${sNum}`;
  };

  const fixtures: TournamentFixture[] = [];

  if (size === 16) {
    // Round 1: 4 Tables (16 Players -> Top 2 per table = 8 advance)
    for (let t = 0; t < 4; t++) {
      const tableSlots = [t * 4 + 1, t * 4 + 2, t * 4 + 3, t * 4 + 4];
      fixtures.push({
        fixtureId: `${tournamentId}_r1_t${t + 1}`,
        matchNumber: t + 1,
        roundNumber: 1,
        tableNumber: t + 1,
        roundName: `Round 1 (16P) · Table ${t + 1}`,
        slotNumbers: tableSlots,
        participantNames: tableSlots.map(getName),
        matchDate,
        matchTime: '10:00 AM',
        matchOrder: t + 1,
        status: 'scheduled',
      });
    }
    // Semi Final: 2 Tables (8 Players -> Top 2 per table = 4 advance)
    fixtures.push({
      fixtureId: `${tournamentId}_r2_t1`,
      matchNumber: 5,
      roundNumber: 2,
      tableNumber: 1,
      roundName: 'Semi Final · Table 1',
      slotNumbers: [],
      participantNames: ['T1 Top 1', 'T1 Top 2', 'T2 Top 1', 'T2 Top 2'],
      matchDate,
      matchTime: '02:00 PM',
      matchOrder: 5,
      status: 'scheduled',
    });
    fixtures.push({
      fixtureId: `${tournamentId}_r2_t2`,
      matchNumber: 6,
      roundNumber: 2,
      tableNumber: 2,
      roundName: 'Semi Final · Table 2',
      slotNumbers: [],
      participantNames: ['T3 Top 1', 'T3 Top 2', 'T4 Top 1', 'T4 Top 2'],
      matchDate,
      matchTime: '02:00 PM',
      matchOrder: 6,
      status: 'scheduled',
    });
    // Grand Final: 1 Table (4 Players)
    fixtures.push({
      fixtureId: `${tournamentId}_r3_gf`,
      matchNumber: 7,
      roundNumber: 3,
      tableNumber: 1,
      roundName: 'Grand Final · Final 4',
      slotNumbers: [],
      participantNames: ['SF1 Top 1', 'SF1 Top 2', 'SF2 Top 1', 'SF2 Top 2'],
      matchDate,
      matchTime: '06:00 PM',
      matchOrder: 7,
      status: 'scheduled',
      isGrandFinale: true,
    });
  } else {
    // 8 Players: Quarter Final (2 Tables) -> Grand Final (1 Table)
    for (let t = 0; t < 2; t++) {
      const tableSlots = [t * 4 + 1, t * 4 + 2, t * 4 + 3, t * 4 + 4];
      fixtures.push({
        fixtureId: `${tournamentId}_r1_t${t + 1}`,
        matchNumber: t + 1,
        roundNumber: 1,
        tableNumber: t + 1,
        roundName: `Round 1 (8P) · Table ${t + 1}`,
        slotNumbers: tableSlots,
        participantNames: tableSlots.map(getName),
        matchDate,
        matchTime: '11:00 AM',
        matchOrder: t + 1,
        status: 'scheduled',
      });
    }
    fixtures.push({
      fixtureId: `${tournamentId}_r2_gf`,
      matchNumber: 3,
      roundNumber: 2,
      tableNumber: 1,
      roundName: 'Grand Final · Final 4',
      slotNumbers: [],
      participantNames: ['T1 Top 1', 'T1 Top 2', 'T2 Top 1', 'T2 Top 2'],
      matchDate,
      matchTime: '05:00 PM',
      matchOrder: 3,
      status: 'scheduled',
      isGrandFinale: true,
    });
  }

  return fixtures;
}

export interface LeagueSlotStanding {
  slotNumber: number;
  teamName: string;
  groupName: string;
  matches: number;
  wins: number;
  totalPoints: number;
  rankingPoints: number;
  tfr: number;
  rank: number;
  status: 'Active' | 'Qualified' | 'Eliminated';
}

export function computeLeagueStandings(
  tournament: TournamentRecord,
  matches: MatchRecord[],
  stageNumber: number,
  tfrFormula: TfrFormulaMode
): LeagueSlotStanding[] {
  const stageSlots =
    stageNumber === 1
      ? tournament.activeSlotNumbersStage1
      : stageNumber === 2
      ? tournament.activeSlotNumbersStage2
      : stageNumber === 3
      ? tournament.activeSlotNumbersStage3
      : tournament.finalistSlotNumbers;

  const slotList = stageSlots.length > 0 ? stageSlots : tournament.slots.map((s) => s.slotNumber);
  const stageFixtures = tournament.fixtures.filter(
    (f) => !f.isGrandFinale && (f.stageNumber || f.roundNumber) === stageNumber
  );
  const scheduledMatchesMap = new Map<number, number>();
  for (const sNum of slotList) {
    scheduledMatchesMap.set(
      sNum,
      stageFixtures.filter((f) => f.slotNumbers.includes(sNum)).length
    );
  }

  const completedStageMatches = matches.filter(
    (m) =>
      m.tournamentId === tournament.tournamentId &&
      m.currentStatus === 'completed' &&
      m.finalResults &&
      stageFixtures.some((f) => f.fixtureId === m.fixtureId)
  );

  const statsMap = new Map<number, LeagueSlotStanding>();
  for (const sNum of slotList) {
    const slot = tournament.slots.find((x) => x.slotNumber === sNum);
    statsMap.set(sNum, {
      slotNumber: sNum,
      teamName: slot?.player1Name || slot?.teamName || `Player ${sNum}`,
      groupName: slot?.groupName || assignGroupForSlot(sNum, tournament.totalTeams),
      matches: 0,
      wins: 0,
      totalPoints: 0,
      rankingPoints: 0,
      tfr: 0,
      rank: 1,
      status: 'Active',
    });
  }

  for (const m of completedStageMatches) {
    const fixture = tournament.fixtures.find((f) => f.fixtureId === m.fixtureId);
    if (!fixture) continue;
    for (let i = 0; i < 4; i++) {
      const sNum = fixture.slotNumbers[i];
      const rec = statsMap.get(sNum);
      if (!rec) continue;
      const p = m.players[i];
      rec.matches += 1;
      if (m.finalResults!.winnerIds.includes(p.playerId) || m.finalResults!.winnerNames.includes(p.playerName)) {
        rec.wins += 1;
      }
      rec.totalPoints += p.totalPoints;
      rec.rankingPoints = Number((rec.rankingPoints + p.rankingPoints).toFixed(2));
    }
  }

  const list = Array.from(statsMap.values()).map((rec) => {
    let tfr = 0;
    if (rec.matches > 0) {
      if (tfrFormula === 'ranking_avg') {
        tfr = Number((rec.rankingPoints / rec.matches).toFixed(3));
      } else if (tfrFormula === 'win_plus_diff') {
        tfr = Number((rec.wins * 2 + rec.rankingPoints - rec.totalPoints / 100).toFixed(3));
      } else {
        tfr = Number(((rec.matches * 100 - rec.totalPoints) / rec.matches).toFixed(3));
      }
    }
    return { ...rec, tfr };
  });

  // Sort by Ranking Points desc, Wins desc, Total Penalty Points asc, TFR desc
  list.sort(
    (a, b) =>
      b.rankingPoints - a.rankingPoints ||
      b.wins - a.wins ||
      a.totalPoints - b.totalPoints ||
      b.tfr - a.tfr
  );

  // Official ranking points bounds per match: +10.0 max (0 pts) down to -0.5 min (121+ pts)
  const MAX_RP_PER_MATCH = 10.0;
  const MIN_RP_PER_MATCH = -0.5;
  const EPS = 1e-9;

  const cutCount = list.length > 4 ? list.length - 4 : list.length;
  const allStageMatchesComplete =
    stageFixtures.length > 0 &&
    list.every((item) => {
      const scheduled = scheduledMatchesMap.get(item.slotNumber) ?? 0;
      return scheduled > 0 && item.matches >= scheduled;
    });

  const bounds = list.map((item) => {
    const scheduled = scheduledMatchesMap.get(item.slotNumber) ?? 0;
    const remaining = Math.max(0, scheduled - item.matches);
    return {
      slotNumber: item.slotNumber,
      minRp: item.rankingPoints + remaining * MIN_RP_PER_MATCH,
      maxRp: item.rankingPoints + remaining * MAX_RP_PER_MATCH,
    };
  });

  return list.map((item, idx) => {
    let status: 'Active' | 'Qualified' | 'Eliminated' = 'Active';

    if (list.length <= 4) {
      if (allStageMatchesComplete) {
        status = idx === 0 ? 'Qualified' : 'Eliminated';
      }
    } else if (completedStageMatches.length > 0 && stageFixtures.length > 0) {
      if (allStageMatchesComplete) {
        status = idx < cutCount ? 'Qualified' : 'Eliminated';
      } else {
        const myBounds = bounds[idx];
        const othersWhoCanFinishAhead = bounds.filter(
          (b) => b.slotNumber !== item.slotNumber && b.maxRp + EPS >= myBounds.minRp
        ).length;
        const othersGuaranteedAhead = bounds.filter(
          (b) => b.slotNumber !== item.slotNumber && b.minRp > myBounds.maxRp + EPS
        ).length;

        if (othersWhoCanFinishAhead < cutCount) {
          status = 'Qualified';
        } else if (othersGuaranteedAhead >= cutCount) {
          status = 'Eliminated';
        }
      }
    }

    return {
      ...item,
      rank: idx + 1,
      status,
    };
  });
}

/**
 * Checks for duplicate team names, duplicate players, or duplicate slots in a tournament.
 */
export function validateRegistrationNoDuplicates(
  slots: TournamentSlot[],
  editingSlotNumber: number,
  teamName: string,
  player1Name: string,
  player2Name?: string
): string | null {
  const norm = (s?: string) => (s || '').trim().toLowerCase();
  const tName = norm(teamName);
  const p1 = norm(player1Name);
  const p2 = norm(player2Name);

  if (p1 && p2 && p1 === p2) {
    return 'Player 1 and Player 2 cannot be the same person inside one team.';
  }

  for (const s of slots) {
    if (s.slotNumber === editingSlotNumber) continue;
    if (tName && norm(s.teamName) === tName && (s.player1Name || s.player2Name)) {
      return `Duplicate Team Name "${teamName}" already registered in Slot ${String(s.slotNumber).padStart(2, '0')}.`;
    }
    const existingPlayers = [norm(s.player1Name), norm(s.player2Name)].filter(Boolean);
    if (p1 && existingPlayers.includes(p1)) {
      return `Duplicate Player "${player1Name}" is already registered in Slot ${String(s.slotNumber).padStart(2, '0')}.`;
    }
    if (p2 && existingPlayers.includes(p2)) {
      return `Duplicate Player "${player2Name}" is already registered in Slot ${String(s.slotNumber).padStart(2, '0')}.`;
    }
  }
  return null;
}

/**
 * Creates a full TournamentRecord with isolated initial slots and fixtures.
 */
export function createTournamentRecord(
  userId: string,
  type: TournamentType,
  customName?: string,
  entryFee = 500
): TournamentRecord {
  const { totalTeams, totalPlayers, defaultName } = getTournamentDefaults(type);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const tournamentId = `trn_${type}_${Date.now().toString(36)}`;
  const slots = createInitialSlots(type, entryFee);

  let fixtures: TournamentFixture[] = [];
  if (type === 'team_knockout_16') {
    fixtures = generateTeamKnockoutFixtures(tournamentId, 16, slots, today);
  } else if (type === 'team_knockout_8') {
    fixtures = generateTeamKnockoutFixtures(tournamentId, 8, slots, today);
  } else if (type === 'rotational_league_16') {
    fixtures = generateRotationalMixStageFixtures(
      tournamentId,
      1,
      Array.from({ length: 16 }, (_, i) => i + 1),
      slots,
      today
    );
  } else if (type === 'rotational_league_12') {
    fixtures = generateRotationalMixStageFixtures(
      tournamentId,
      1,
      Array.from({ length: 12 }, (_, i) => i + 1),
      slots,
      today
    );
  } else if (type === 'rotational_league_8') {
    fixtures = generateRotationalMixStageFixtures(
      tournamentId,
      1,
      Array.from({ length: 8 }, (_, i) => i + 1),
      slots,
      today
    );
  } else if (type === 'individual_knockout_16') {
    fixtures = generateIndividualKnockoutFixtures(tournamentId, 16, slots, today);
  } else {
    fixtures = generateIndividualKnockoutFixtures(tournamentId, 8, slots, today);
  }

  const allSlotNums = slots.map((s) => s.slotNumber);

  return {
    tournamentId,
    userId,
    tournamentName: customName || defaultName,
    tournamentType: type,
    totalTeams,
    totalPlayers,
    status: 'registration',
    registrationOpen: true,
    rosterLocked: false,
    grandFinalTarget: 100,
    currentStage: 1,
    slots,
    fixtures,
    activeSlotNumbersStage1: allSlotNums,
    activeSlotNumbersStage2: [],
    activeSlotNumbersStage3: [],
    finalistSlotNumbers: [],
    rulesConfig: {
      tfrFormula: 'ranking_avg',
      prizeChampion: 'Champion Trophy + Gold Medal',
      prizeRunnerUp: 'Runner-Up Trophy + Silver Medal',
      prizeThird: 'Bronze Certificate',
      entryFee,
    },
    startDate: today,
    updatedAtIso: new Date().toISOString(),
  };
}
