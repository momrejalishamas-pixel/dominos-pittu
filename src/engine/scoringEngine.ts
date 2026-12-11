import {
  DominoTile,
  Language,
  MatchCategory,
  MatchFinalResults,
  MatchRecord,
  MatchRound,
  PlayerCareerRecord,
  PlayerMatchEntry,
  RoundCell,
  RoundEventType,
  RoundFinalStatus,
  RoundTileAssignment,
} from '../types/domino';

/**
 * Generates the official 28 Standard Double-Six Domino Tiles (0-0 to 6-6).
 */
export const ALL_28_DOMINO_TILES: DominoTile[] = (() => {
  const tiles: DominoTile[] = [];
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) {
      tiles.push({
        id: `${a}-${b}`,
        a,
        b,
        value: a + b,
        isDouble: a === b,
      });
    }
  }
  return tiles;
})();

export function getTileById(id: string): DominoTile | undefined {
  return ALL_28_DOMINO_TILES.find((t) => t.id === id);
}

export function calculateTilesPoints(tileIds: string[]): number {
  return tileIds.reduce((sum, id) => {
    const tile = getTileById(id);
    return sum + (tile ? tile.value : 0);
  }, 0);
}

/**
 * Rule 4.8: Four-Doubles Rule
 * If any player receives 4 or more double tiles (0-0, 1-1, ..., 6-6), the round is VOID.
 */
export function hasFourDoubles(tileIds: string[]): boolean {
  const doubleCount = tileIds.filter((id) => getTileById(id)?.isDouble).length;
  return doubleCount >= 4;
}

/**
 * Rule 4.13 & 4.14: Official Ranking Point Chart & Minus Ranking System
 */
export function calculateOfficialRankingPoints(totalPoints: number): number {
  if (totalPoints <= 0) return 10.0;
  if (totalPoints === 1) return 9.0;
  if (totalPoints === 2) return 8.0;
  if (totalPoints === 3) return 7.0;
  if (totalPoints === 4) return 6.0;
  if (totalPoints === 5) return 5.0;
  if (totalPoints === 6) return 4.0;
  if (totalPoints === 7) return 3.0;
  if (totalPoints === 8) return 2.0;
  if (totalPoints === 9) return 1.0;
  if (totalPoints === 10) return 0.99;
  if (totalPoints >= 11 && totalPoints <= 30) return 0.9;
  if (totalPoints >= 31 && totalPoints <= 50) return 0.8;
  if (totalPoints >= 51 && totalPoints <= 60) return 0.7;
  if (totalPoints >= 61 && totalPoints <= 70) return 0.6;
  if (totalPoints >= 71 && totalPoints <= 80) return 0.5;
  if (totalPoints >= 81 && totalPoints <= 90) return 0.4;
  if (totalPoints >= 91 && totalPoints <= 100) return 0.3;
  if (totalPoints >= 101 && totalPoints <= 120) return -0.25;
  return -0.5; // 121-150+
}

export function createEmptyCell(): RoundCell {
  return {
    points: 0,
    selectedTiles: [],
    eventType: 'normal',
    isStarter: false,
    isBlocker: false,
    isEntered: false,
  };
}

export function createEmptyDraftCells(): [RoundCell, RoundCell, RoundCell, RoundCell] {
  return [createEmptyCell(), createEmptyCell(), createEmptyCell(), createEmptyCell()];
}

export function deriveRoundFinalStatus(roundEvent: RoundEventType): RoundFinalStatus {
  if (roundEvent === 'mit') return 'ended_by_mit';
  if (roundEvent === 'hold') return 'ended_by_hold';
  if (roundEvent === 'void' || roundEvent === 'four_doubles') return 'void';
  return 'completed_normal';
}

export function buildRoundTileAssignments(
  cells: [RoundCell, RoundCell, RoundCell, RoundCell],
  players: [PlayerMatchEntry, PlayerMatchEntry, PlayerMatchEntry, PlayerMatchEntry]
): RoundTileAssignment[] {
  const assignments: RoundTileAssignment[] = [];
  for (let i = 0; i < 4; i++) {
    const slotIndex = i as 0 | 1 | 2 | 3;
    const playerName = players[slotIndex]?.playerName || `Player ${slotIndex + 1}`;
    for (const tileId of cells[slotIndex].selectedTiles || []) {
      assignments.push({ tileId, slotIndex, playerName });
    }
  }
  return assignments;
}

export function findClaimedTilesForOtherSlots(
  draftCells: [RoundCell, RoundCell, RoundCell, RoundCell],
  currentSlot: 0 | 1 | 2 | 3,
  players: [PlayerMatchEntry, PlayerMatchEntry, PlayerMatchEntry, PlayerMatchEntry]
): Record<string, { slotIndex: 0 | 1 | 2 | 3; playerName: string }> {
  const claimed: Record<string, { slotIndex: 0 | 1 | 2 | 3; playerName: string }> = {};
  for (let i = 0; i < 4; i++) {
    if (i === currentSlot) continue;
    const slotIndex = i as 0 | 1 | 2 | 3;
    const playerName = players[slotIndex]?.playerName || `Player ${slotIndex + 1}`;
    for (const tileId of draftCells[slotIndex].selectedTiles || []) {
      if (!claimed[tileId]) {
        claimed[tileId] = { slotIndex, playerName };
      }
    }
  }
  return claimed;
}

export interface DuplicateTileConflict {
  tileId: string;
  existingSlot: 0 | 1 | 2 | 3;
  existingPlayerName: string;
  duplicateSlot: 0 | 1 | 2 | 3;
  duplicatePlayerName: string;
}

export function findDuplicateTilesInDraft(
  draftCells: [RoundCell, RoundCell, RoundCell, RoundCell],
  players: [PlayerMatchEntry, PlayerMatchEntry, PlayerMatchEntry, PlayerMatchEntry],
  candidateSlot?: 0 | 1 | 2 | 3,
  candidateTiles?: string[]
): DuplicateTileConflict | null {
  if (candidateSlot !== undefined && candidateTiles !== undefined) {
    const seenSelf = new Set<string>();
    for (const tileId of candidateTiles) {
      const pName = players[candidateSlot]?.playerName || `Player ${candidateSlot + 1}`;
      if (seenSelf.has(tileId)) {
        return {
          tileId,
          existingSlot: candidateSlot,
          existingPlayerName: pName,
          duplicateSlot: candidateSlot,
          duplicatePlayerName: pName,
        };
      }
      seenSelf.add(tileId);
    }

    const claimedOthers = findClaimedTilesForOtherSlots(draftCells, candidateSlot, players);
    for (const tileId of candidateTiles) {
      const existing = claimedOthers[tileId];
      if (existing) {
        return {
          tileId,
          existingSlot: existing.slotIndex,
          existingPlayerName: existing.playerName,
          duplicateSlot: candidateSlot,
          duplicatePlayerName: players[candidateSlot]?.playerName || `Player ${candidateSlot + 1}`,
        };
      }
    }
    return null;
  }

  const seen = new Map<string, { slot: 0 | 1 | 2 | 3; name: string }>();
  for (let i = 0; i < 4; i++) {
    const slot = i as 0 | 1 | 2 | 3;
    const name = players[slot]?.playerName || `Player ${slot + 1}`;
    for (const tileId of draftCells[slot].selectedTiles || []) {
      const prev = seen.get(tileId);
      if (prev) {
        return {
          tileId,
          existingSlot: prev.slot,
          existingPlayerName: prev.name,
          duplicateSlot: slot,
          duplicatePlayerName: name,
        };
      }
      seen.set(tileId, { slot, name });
    }
  }
  return null;
}

export function formatDuplicateTileAlert(
  conflict: DuplicateTileConflict,
  language: Language
): string {
  const tile = getTileById(conflict.tileId);
  const label = tile ? `${tile.a}|${tile.b}` : conflict.tileId;
  if (language === 'bn') {
    return `সতর্কবার্তা! এই ঘুটিটি (${label}) ইতিমধ্যে ${conflict.existingPlayerName}-এর খাতায় এই রাউন্ডে এন্ট্রি করা হয়েছে। একই ঘুটি দ্বিতীয়বার এন্ট্রি করা যাবে না।`;
  }
  return `Warning! Tile (${label}) has already been entered for ${conflict.existingPlayerName} in this round. The same tile cannot be entered twice.`;
}

export function getActiveRoundEndingState(
  draftCells: [RoundCell, RoundCell, RoundCell, RoundCell]
): {
  mitSlot: 0 | 1 | 2 | 3 | null;
  holdSlot: 0 | 1 | 2 | 3 | null;
} {
  const mitIdx = draftCells.findIndex((c) => c.eventType === 'mit');
  const holdIdx = draftCells.findIndex((c) => c.eventType === 'hold');
  return {
    mitSlot: mitIdx >= 0 ? (mitIdx as 0 | 1 | 2 | 3) : null,
    holdSlot: holdIdx >= 0 ? (holdIdx as 0 | 1 | 2 | 3) : null,
  };
}

export function validateRoundSubmission(
  cells: [RoundCell, RoundCell, RoundCell, RoundCell],
  roundEvent: RoundEventType,
  players: [PlayerMatchEntry, PlayerMatchEntry, PlayerMatchEntry, PlayerMatchEntry],
  language: Language,
  options?: { allowLegacyNormal?: boolean; holdThreshold?: number }
): { ok: true } | { ok: false; reason: string } {
  const bn = language === 'bn';

  if (roundEvent !== 'void' && roundEvent !== 'four_doubles') {
    const mitSlots = cells
      .map((c, i) => (c.eventType === 'mit' ? i : -1))
      .filter((i) => i >= 0);
    const holdSlots = cells
      .map((c, i) => (c.eventType === 'hold' ? i : -1))
      .filter((i) => i >= 0);

    if (mitSlots.length > 0 && holdSlots.length > 0) {
      return {
        ok: false,
        reason: bn
          ? 'সতর্কবার্তা! একই রাউন্ডে MIT এবং HOLD একসঙ্গে হতে পারবে না। যেকোনো একটি কার্যকর হবে।'
          : 'Warning! MIT and HOLD cannot occur together in the same round.',
      };
    }

    if (mitSlots.length > 1) {
      return {
        ok: false,
        reason: bn
          ? 'সতর্কবার্তা! একই রাউন্ডে একাধিক প্লেয়ার MIT পেতে পারবে না।'
          : 'Warning! Only one player can achieve MIT in a single round.',
      };
    }

    if (holdSlots.length > 1) {
      return {
        ok: false,
        reason: bn
          ? 'সতর্কবার্তা! একই রাউন্ডে একাধিক প্লেয়ার HOLD করতে পারবে না।'
          : 'Warning! Only one player can declare HOLD in a single round.',
      };
    }

    if (roundEvent === 'mit' && holdSlots.length > 0) {
      return {
        ok: false,
        reason: bn
          ? 'সতর্কবার্তা! MIT রাউন্ডে HOLD কার্যকর করা যাবে না।'
          : 'Warning! HOLD cannot be recorded in an MIT round.',
      };
    }

    if (roundEvent === 'hold' && mitSlots.length > 0) {
      return {
        ok: false,
        reason: bn
          ? 'সতর্কবার্তা! HOLD রাউন্ডে MIT কার্যকর করা যাবে না।'
          : 'Warning! MIT cannot be recorded in a HOLD round.',
      };
    }

    if (!options?.allowLegacyNormal) {
      const holdLimit = options?.holdThreshold ?? 7;
      if (roundEvent === 'normal' || (mitSlots.length === 0 && holdSlots.length === 0)) {
        return {
          ok: false,
          reason: bn
            ? `সতর্কবার্তা! MIT বা HOLD ছাড়া ৪ জন প্লেয়ারের একসঙ্গে পয়েন্ট এন্ট্রি করা যাবে না। অন্তত ১ জনকে MIT করতে হবে অথবা ≤ ${holdLimit} পয়েন্ট হাতে রেখে HOLD করতে হবে।`
            : `Warning! All 4 players cannot enter points without MIT or HOLD. One player must achieve MIT or declare HOLD (≤ ${holdLimit} pts).`,
        };
      }
    }
  }

  const duplicate = findDuplicateTilesInDraft(cells, players);
  if (duplicate) {
    return {
      ok: false,
      reason: formatDuplicateTileAlert(duplicate, language),
    };
  }

  return { ok: true };
}

export function isTeamCategory(category: MatchCategory): boolean {
  return category === 'team_friendly' || category === 'team_knockout';
}

export interface EvaluationOutcome {
  players: [PlayerMatchEntry, PlayerMatchEntry, PlayerMatchEntry, PlayerMatchEntry];
  isCompleted: boolean;
  isTieBreakerActive: boolean;
  finalResults?: MatchFinalResults;
}

/**
 * Central Scoring Engine: Evaluates all rounds, computes totals, ranks,
 * MIT/Hold/Start counts, Ranking Points, Tie-Breakers, Joint 3rd, and 2x2 Team Rules.
 */
export function evaluateMatchState(match: MatchRecord): EvaluationOutcome {
  const players = match.players.map((p) => ({
    ...p,
    totalPoints: 0,
    startCount: 0,
    mitCount: 0,
    holdCount: 0,
    rank: 0,
    rankingPoints: 10.0,
    isOut: false,
  })) as [PlayerMatchEntry, PlayerMatchEntry, PlayerMatchEntry, PlayerMatchEntry];

  let tieBreakerRoundsPlayed = 0;

  for (const round of match.rounds) {
    if (round.isTieBreaker) tieBreakerRoundsPlayed++;
    for (let i = 0; i < 4; i++) {
      const cell = round.cells[i];
      if (cell.isStarter) {
        players[i].startCount += 1;
      }
      if (round.roundEvent === 'void' || round.roundEvent === 'four_doubles') {
        continue; // Void / Four-doubles adds 0 points
      }
      if (cell.eventType === 'mit' && round.roundEvent !== 'hold') {
        players[i].mitCount += 1;
      }
      if (cell.eventType === 'hold' && cell.isBlocker && round.roundEvent !== 'mit') {
        players[i].holdCount += 1;
      }
      players[i].totalPoints += cell.points;
    }
  }

  const target = match.targetPoints || 100;
  const hasScoredRound = match.rounds.some(
    (r) => r.roundEvent !== 'void' && r.roundEvent !== 'four_doubles'
  );
  const hasAnyPoints = players.some((p) => p.totalPoints > 0);
  const shouldAssignRank = hasScoredRound && hasAnyPoints;

  // Assign individual ranking points and competition ranks (lowest points = rank 1)
  // STRICT RULE: Before any point entry / positive scored round, Rank remains blank (0)
  const sorted = [...players].sort((a, b) => a.totalPoints - b.totalPoints);
  let currentRank = 1;
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i].totalPoints > sorted[i - 1].totalPoints) {
      currentRank = i + 1;
    }
    const targetPlayer = players[sorted[i].slotIndex];
    targetPlayer.rank = shouldAssignRank ? currentRank : 0;
    targetPlayer.rankingPoints = calculateOfficialRankingPoints(targetPlayer.totalPoints);
    targetPlayer.isOut = targetPlayer.totalPoints >= target;
  }

  const teamMatch = isTeamCategory(match.matchType);

  if (!teamMatch) {
    // 1v1v1v1 Rules (Part 4.10, 4.11, 4.12)
    const anyReachedTarget = players.some((p) => p.totalPoints >= target);

    if (!anyReachedTarget) {
      return {
        players,
        isCompleted: false,
        isTieBreakerActive: false,
      };
    }

    // Check if 1st and 2nd are distinctly separated
    // sorted[0] = lowest, sorted[1] = 2nd lowest, sorted[2] = 3rd lowest, sorted[3] = highest
    const tieForFirst = sorted[0].totalPoints === sorted[1].totalPoints;
    const tieForSecond = sorted[1].totalPoints === sorted[2].totalPoints;

    if (tieForFirst || tieForSecond) {
      return {
        players,
        isCompleted: false,
        isTieBreakerActive: true,
      };
    }

    // 1st and 2nd are distinct -> Game Over! (Even if 3rd & 4th are tied: Joint 3rd)
    const isJointThird = sorted[2].totalPoints === sorted[3].totalPoints;
    const p1 = players[sorted[0].slotIndex];
    const p2 = players[sorted[1].slotIndex];
    const p3 = players[sorted[2].slotIndex];
    const p4 = players[sorted[3].slotIndex];

    const finalResults: MatchFinalResults = {
      winnerIds: [p1.playerId, p2.playerId],
      winnerNames: [p1.playerName, p2.playerName],
      loserIds: [p3.playerId, p4.playerId],
      loserNames: [p3.playerName, p4.playerName],
      tieBreakerRoundsPlayed,
      isJointThird,
      completedAt: match.finalResults?.completedAt || new Date().toISOString(),
      rankings: sorted.map((s) => ({
        slotIndex: s.slotIndex,
        playerId: s.playerId,
        playerName: s.playerName,
        totalPoints: s.totalPoints,
        rankingPoints: s.rankingPoints,
        rank: players[s.slotIndex].rank,
        mitCount: s.mitCount,
        holdCount: s.holdCount,
        startCount: s.startCount,
        teamName: s.teamName,
      })),
    };

    return {
      players,
      isCompleted: true,
      isTieBreakerActive: false,
      finalResults,
    };
  } else {
    // 2x2 TEAM MATCH RULES (Part 7 & Part 8.12)
    // Team A = Player 1 (idx 0) + Player 3 (idx 2)
    // Team B = Player 2 (idx 1) + Player 4 (idx 3)
    const teamATotal = players[0].totalPoints + players[2].totalPoints;
    const teamBTotal = players[1].totalPoints + players[3].totalPoints;
    const teamAName = players[0].teamName || players[2].teamName || 'Team A';
    const teamBName = players[1].teamName || players[3].teamName || 'Team B';

    const teamABothOut = players[0].totalPoints >= target && players[2].totalPoints >= target;
    const teamBBothOut = players[1].totalPoints >= target && players[3].totalPoints >= target;
    const anyOneOut = players.some((p) => p.totalPoints >= target);

    if (!anyOneOut) {
      return {
        players,
        isCompleted: false,
        isTieBreakerActive: false,
      };
    }

    let winningTeam: 'Team A' | 'Team B' | null = null;

    // Example 3: One team has BOTH players >= target while the other does not -> that team loses immediately
    if (teamABothOut && !teamBBothOut) {
      winningTeam = 'Team B';
    } else if (teamBBothOut && !teamABothOut) {
      winningTeam = 'Team A';
    } else {
      // Either both teams have both players >= target (Examples 4 & 5) or at least one player hit target (Examples 1 & 2)
      if (teamATotal < teamBTotal) {
        winningTeam = 'Team A';
      } else if (teamBTotal < teamATotal) {
        winningTeam = 'Team B';
      } else {
        // Team Totals are equal -> Tie-Breaker!
        return {
          players,
          isCompleted: false,
          isTieBreakerActive: true,
        };
      }
    }

    const winners = winningTeam === 'Team A' ? [players[0], players[2]] : [players[1], players[3]];
    const losers = winningTeam === 'Team A' ? [players[1], players[3]] : [players[0], players[2]];

    const finalResults: MatchFinalResults = {
      winnerIds: winners.map((w) => w.playerId),
      winnerNames: winners.map((w) => w.playerName),
      loserIds: losers.map((l) => l.playerId),
      loserNames: losers.map((l) => l.playerName),
      winningTeam,
      winningTeamName: winningTeam === 'Team A' ? teamAName : teamBName,
      losingTeamName: winningTeam === 'Team A' ? teamBName : teamAName,
      teamATotal,
      teamBTotal,
      tieBreakerRoundsPlayed,
      isJointThird: false,
      completedAt: match.finalResults?.completedAt || new Date().toISOString(),
      rankings: sorted.map((s) => ({
        slotIndex: s.slotIndex,
        playerId: s.playerId,
        playerName: s.playerName,
        totalPoints: s.totalPoints,
        rankingPoints: s.rankingPoints,
        rank: players[s.slotIndex].rank,
        mitCount: s.mitCount,
        holdCount: s.holdCount,
        startCount: s.startCount,
        teamName: s.teamName,
      })),
    };

    return {
      players,
      isCompleted: true,
      isTieBreakerActive: false,
      finalResults,
    };
  }
}

/**
 * Evaluates Hold Bajimat vs Void Round based strictly on the BLOCKER PLAYER's hand points.
 * Golden Rule (Part 4.6): <= threshold => HOLD BAJIMAT; > threshold => VOID ROUND.
 */
export function resolveHoldRound(
  draftCells: [RoundCell, RoundCell, RoundCell, RoundCell],
  blockerIndex: 0 | 1 | 2 | 3,
  starterIndex: 0 | 1 | 2 | 3,
  holdThreshold: 5 | 7 | 10
): {
  roundEvent: 'hold' | 'void';
  cells: [RoundCell, RoundCell, RoundCell, RoundCell];
  blockerPoints: number;
} {
  const blockerPoints = draftCells[blockerIndex].points;
  const isHold = blockerPoints <= holdThreshold;

  if (!isHold) {
    // VOID ROUND — No penalty points added to anyone
    const voidCells = draftCells.map((cell, idx) => ({
      points: 0,
      selectedTiles: cell.selectedTiles,
      eventType: 'void' as RoundEventType,
      isStarter: idx === starterIndex,
      isBlocker: idx === blockerIndex,
    })) as [RoundCell, RoundCell, RoundCell, RoundCell];

    return {
      roundEvent: 'void',
      cells: voidCells,
      blockerPoints,
    };
  }

  // HOLD BAJIMAT — Blocker keeps their points (<= threshold) & gets Hold Count +1; others add their hand points
  const holdCells = draftCells.map((cell, idx) => ({
    points: cell.points,
    selectedTiles: cell.selectedTiles,
    eventType: (idx === blockerIndex ? 'hold' : 'normal') as RoundEventType,
    isStarter: idx === starterIndex,
    isBlocker: idx === blockerIndex,
  })) as [RoundCell, RoundCell, RoundCell, RoundCell];

  return {
    roundEvent: 'hold',
    cells: holdCells,
    blockerPoints,
  };
}

/**
 * Resolves Direct Bajimat MIT (0):
 * MIT player gets 0 points & MIT Count +1; remaining 3 players keep their hand points.
 */
export function resolveMitRound(
  draftCells: [RoundCell, RoundCell, RoundCell, RoundCell],
  mitPlayerIndex: 0 | 1 | 2 | 3,
  starterIndex: 0 | 1 | 2 | 3
): [RoundCell, RoundCell, RoundCell, RoundCell] {
  return draftCells.map((cell, idx) => ({
    points: idx === mitPlayerIndex ? 0 : cell.points,
    selectedTiles: idx === mitPlayerIndex ? [] : cell.selectedTiles,
    eventType: (idx === mitPlayerIndex ? 'mit' : 'normal') as RoundEventType,
    isStarter: idx === starterIndex,
    isBlocker: false,
  })) as [RoundCell, RoundCell, RoundCell, RoundCell];
}

/**
 * Aggregates career statistics per player across all completed matches (Part 13).
 */
export function computePlayerCareers(matches: MatchRecord[]): PlayerCareerRecord[] {
  const map = new Map<string, PlayerCareerRecord>();

  const completedMatches = matches
    .filter((m) => m.currentStatus === 'completed' && m.finalResults)
    .sort((a, b) => (a.endTime || a.updatedAtIso).localeCompare(b.endTime || b.updatedAtIso));

  for (const match of completedMatches) {
    const res = match.finalResults!;
    const tournamentTrack = new Set<string>();

    for (const p of match.players) {
      const key = p.playerName.trim().toLowerCase();
      if (!key) continue;

      let rec = map.get(key);
      if (!rec) {
        rec = {
          playerId: p.playerId || key.replace(/[^a-z0-9]/g, '_'),
          playerName: p.playerName.trim(),
          totalMatches: 0,
          totalWins: 0,
          totalLosses: 0,
          winPercentage: 0,
          averageScore: 0,
          bestScore: null,
          totalPenaltyPoints: 0,
          rankingPoints: 0,
          totalMit: 0,
          totalHold: 0,
          totalStarts: 0,
          tournamentsParticipated: 0,
          last5Form: [],
          formatBreakdown: {
            f16: { matches: 0, wins: 0, avgScore: 0, rankingPoints: 0 },
            f12: { matches: 0, wins: 0, avgScore: 0, rankingPoints: 0 },
            f8: { matches: 0, wins: 0, avgScore: 0, rankingPoints: 0 },
            f4: { matches: 0, wins: 0, avgScore: 0, rankingPoints: 0 },
          },
        };
        map.set(key, rec);
      }

      const isWinner = res.winnerIds.includes(p.playerId) || res.winnerNames.includes(p.playerName);
      rec.totalMatches += 1;
      if (isWinner) rec.totalWins += 1;
      else rec.totalLosses += 1;

      rec.totalPenaltyPoints += p.totalPoints;
      rec.rankingPoints = Number((rec.rankingPoints + p.rankingPoints).toFixed(2));
      rec.totalMit += p.mitCount;
      rec.totalHold += p.holdCount;
      rec.totalStarts += p.startCount;

      if (rec.bestScore === null || p.totalPoints < rec.bestScore) {
        rec.bestScore = p.totalPoints;
      }

      rec.last5Form.push(isWinner ? 'W' : 'L');
      if (rec.last5Form.length > 5) rec.last5Form.shift();

      if (match.tournamentId && !tournamentTrack.has(`${key}:${match.tournamentId}`)) {
        tournamentTrack.add(`${key}:${match.tournamentId}`);
        rec.tournamentsParticipated += 1;
      }

      // Format breakdown (16, 12, 8, 4/Finals)
      const stageStr = `${match.tournamentType || ''} ${match.stageLabel || ''} ${match.scheduleLabel || ''}`.toLowerCase();
      let bucketKey: keyof PlayerCareerRecord['formatBreakdown'] = 'f4';
      if (stageStr.includes('16') && !stageStr.includes('final')) bucketKey = 'f16';
      else if (stageStr.includes('12')) bucketKey = 'f12';
      else if (stageStr.includes('8') || stageStr.includes('quarter')) bucketKey = 'f8';
      else if (match.isGrandFinale || stageStr.includes('semi') || stageStr.includes('final') || !match.tournamentId) {
        bucketKey = 'f4';
      }

      const b = rec.formatBreakdown[bucketKey];
      const prevTotal = b.avgScore * b.matches;
      b.matches += 1;
      if (isWinner) b.wins += 1;
      b.avgScore = Number(((prevTotal + p.totalPoints) / b.matches).toFixed(1));
      b.rankingPoints = Number((b.rankingPoints + p.rankingPoints).toFixed(2));

      rec.winPercentage = Number(((rec.totalWins / rec.totalMatches) * 100).toFixed(1));
      rec.averageScore = Number((rec.totalPenaltyPoints / rec.totalMatches).toFixed(1));
    }
  }

  return Array.from(map.values()).sort((a, b) => b.rankingPoints - a.rankingPoints || a.averageScore - b.averageScore);
}

export function formatTileLabel(tileId: string): string {
  const tile = getTileById(tileId);
  if (tile) return `${tile.a}|${tile.b}`;
  return tileId.replace('-', '|');
}

export interface PlayerMatchTileSummary {
  slotIndex: 0 | 1 | 2 | 3;
  playerName: string;
  totalTilesLeft: number;
  lastRoundTilesLeft: number;
  lastRoundTiles: string[];
  allTilesLeft: string[];
  manualRoundsWithoutTiles: number;
  roundDetails: {
    roundNumber: number;
    roundEvent: RoundEventType;
    points: number;
    tiles: string[];
  }[];
}

/**
 * Computes how many tiles and which exact domino tiles each player had remaining
 * across every round (and final round) of a match.
 */
export function computeMatchRemainingTilesSummary(match: MatchRecord): PlayerMatchTileSummary[] {
  return ([0, 1, 2, 3] as const).map((slotIndex) => {
    const playerName = match.players[slotIndex]?.playerName || `Player ${slotIndex + 1}`;
    const allTilesLeft: string[] = [];
    let manualRoundsWithoutTiles = 0;

    const roundDetails = match.rounds.map((r) => {
      const cell = r.cells[slotIndex];
      const tiles = Array.isArray(cell?.selectedTiles) ? [...cell.selectedTiles] : [];
      const points = cell?.points ?? 0;
      const roundEvent = cell?.eventType || r.roundEvent;

      if (tiles.length > 0) {
        allTilesLeft.push(...tiles);
      } else if (points > 0 && roundEvent !== 'mit') {
        manualRoundsWithoutTiles += 1;
      }

      return {
        roundNumber: r.roundNumber,
        roundEvent,
        points,
        tiles,
      };
    });

    const lastRound = roundDetails.length > 0 ? roundDetails[roundDetails.length - 1] : null;

    return {
      slotIndex,
      playerName,
      totalTilesLeft: allTilesLeft.length,
      lastRoundTilesLeft: lastRound ? lastRound.tiles.length : 0,
      lastRoundTiles: lastRound ? lastRound.tiles : [],
      allTilesLeft,
      manualRoundsWithoutTiles,
      roundDetails,
    };
  });
}

/**
 * Generates CSV content for a Match Scoreboard (Part 5.7) including remaining tiles.
 */
export function generateMatchCsv(match: MatchRecord): string {
  const headers = [
    'Round',
    'Event',
    `${match.players[0].playerName} (P1)`,
    `${match.players[1].playerName} (P2)`,
    `${match.players[2].playerName} (P3)`,
    `${match.players[3].playerName} (P4)`,
  ];
  const rows = match.rounds.map((r) => [
    String(r.roundNumber),
    r.roundEvent.toUpperCase() + (r.isTieBreaker ? ' (TB)' : ''),
    ...r.cells.map((c) => {
      const tiles = Array.isArray(c.selectedTiles) ? c.selectedTiles : [];
      const tileInfo =
        tiles.length > 0
          ? ` [${tiles.length}T: ${tiles.map(formatTileLabel).join(' ')}]`
          : c.eventType === 'mit'
          ? ' [0T]'
          : '';
      return `${c.points}${c.isStarter ? ' [S]' : ''}${c.eventType === 'mit' ? ' [MIT]' : ''}${c.eventType === 'hold' ? ' [HOLD]' : ''}${tileInfo}`;
    }),
  ]);
  const tileSummaries = computeMatchRemainingTilesSummary(match);
  rows.push([
    'TOTAL',
    match.currentStatus.toUpperCase(),
    ...match.players.map((p, idx) => {
      const tSum = tileSummaries[idx];
      return `${p.totalPoints} (${tSum.totalTilesLeft}T left, ${p.rank > 0 ? `Rank #${p.rank}` : 'Unranked'}, RP ${p.rankingPoints.toFixed(2)})`;
    }),
  ]);

  const escapeCsv = (v: string) => `"${v.replace(/"/g, '""')}"`;
  return [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');
}

export function getLocalIsoDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatLocalTimestamp(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  const timeStr = dt.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return `${getLocalIsoDateString(dt)} · ${timeStr}`;
}

export function isUnplayedBlankMatch(match: MatchRecord): boolean {
  if (match.rounds.length > 0) return false;
  if (match.currentStatus === 'completed') return false;
  if (match.players.some((p) => p.totalPoints > 0)) return false;
  const hasAnyDraft = match.draftCells.some(
    (c) =>
      c.isEntered ||
      c.points > 0 ||
      c.selectedTiles.length > 0 ||
      c.eventType === 'mit' ||
      c.eventType === 'hold'
  );
  return !hasAnyDraft;
}

export function deriveMatchTitleFromPlayers(match: MatchRecord): string {
  if (match.tournamentId && match.fixtureId) return match.matchTitle;
  if (isTeamCategory(match.matchType)) {
    const teamA = match.players[0].teamName || 'Team A';
    const teamB = match.players[1].teamName || 'Team B';
    return `${teamA} vs ${teamB}`;
  }
  return match.players
    .map((p, idx) => p.playerName.trim() || `Player ${idx + 1}`)
    .join(' vs ');
}


