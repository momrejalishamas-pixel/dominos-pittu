import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ALL_28_DOMINO_TILES,
  calculateTilesPoints,
  createEmptyCell,
  evaluateMatchState,
  formatTileLabel,
  getLocalIsoDateString,
  getTileById,
  hasFourDoubles,
} from '../engine/scoringEngine';
import {
  BoardDominoPlacement,
  MatchRecord,
  MatchRound,
  OnlinePrivateHand,
  OnlineRoomRecord,
  OnlineRoomRoundSummary,
  OnlineRoomSeat,
  RoundCell,
} from '../types/domino';
import { db, handleFirestoreError, OperationType } from './firebase';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = 'DP';
  for (let i = 0; i < 4; i++) {
    code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
}

function shuffle28Tiles(): string[] {
  const ids = ALL_28_DOMINO_TILES.map((t) => t.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = ids[i];
    ids[i] = ids[j];
    ids[j] = tmp;
  }
  return ids;
}

/**
 * Rule 3: Automatically identifies the player slot holding 0|0 (Blank Double).
 */
export function findZeroZeroStarterSlot(
  hands: [string[], string[], string[], string[]]
): 0 | 1 | 2 | 3 {
  const idx = hands.findIndex((hand) => hand.includes('0-0'));
  if (idx < 0 || idx > 3) {
    throw new Error('ZERO_ZERO_NOT_FOUND_IN_DEAL');
  }
  return idx as 0 | 1 | 2 | 3;
}

/**
 * Rule 3: Mandatory 0|0 opening move when board is empty; normal matching ends afterward.
 */
export function getPlayableSides(
  tileId: string,
  leftEnd: number | null,
  rightEnd: number | null,
  isOpeningMove = false
): ('left' | 'right')[] {
  const tile = getTileById(tileId);
  if (!tile) return [];
  if (isOpeningMove || leftEnd === null || rightEnd === null) {
    return tileId === '0-0' ? ['left'] : [];
  }
  const sides: ('left' | 'right')[] = [];
  if (tile.a === leftEnd || tile.b === leftEnd) {
    sides.push('left');
  }
  if (tile.a === rightEnd || tile.b === rightEnd) {
    if (leftEnd !== rightEnd || sides.length === 0) {
      sides.push('right');
    }
  }
  return sides;
}

export function getPlayableTileIds(
  tiles: string[],
  leftEnd: number | null,
  rightEnd: number | null,
  isOpeningMove = false
): string[] {
  return tiles.filter(
    (id) => getPlayableSides(id, leftEnd, rightEnd, isOpeningMove).length > 0
  );
}

/**
 * Rule 1: MIT / HOLD winner automatically receives Next Deal Distribution Power.
 * On VOID (block > holdThreshold or Four-Doubles VOID), existing dealer retains deal power.
 */
export function resolveNextDealerOnSettlement(
  seats: OnlineRoomSeat[],
  currentDealerUid: string,
  currentDealerSlot: 0 | 1 | 2 | 3,
  outcome: {
    roundEvent: OnlineRoomRoundSummary['roundEvent'];
    mitSlot?: 0 | 1 | 2 | 3 | null;
    blockerSlot?: 0 | 1 | 2 | 3 | null;
  }
): { dealerUid: string; dealerSlot: 0 | 1 | 2 | 3 } {
  if (outcome.roundEvent === 'mit' && outcome.mitSlot !== null && outcome.mitSlot !== undefined) {
    const winnerSeat = seats[outcome.mitSlot];
    if (winnerSeat) {
      return { dealerUid: winnerSeat.uid, dealerSlot: outcome.mitSlot };
    }
  }
  if (
    outcome.roundEvent === 'hold' &&
    outcome.blockerSlot !== null &&
    outcome.blockerSlot !== undefined
  ) {
    const holdSeat = seats[outcome.blockerSlot];
    if (holdSeat) {
      return { dealerUid: holdSeat.uid, dealerSlot: outcome.blockerSlot };
    }
  }
  return { dealerUid: currentDealerUid, dealerSlot: currentDealerSlot };
}

/**
 * Rule 4: Pure backend/engine validator rejecting Pass when any playable matching tile exists
 * or when 0|0 opening move has not yet been played.
 */
export function validatePassAction(
  room: Pick<OnlineRoomRecord, 'status' | 'boardTiles' | 'leftEnd' | 'rightEnd' | 'turnSlot' | 'seats'>,
  uid: string,
  handTiles: string[]
):
  | { ok: true }
  | {
      ok: false;
      code:
        | 'ROUND_NOT_PLAYING'
        | 'NOT_YOUR_TURN'
        | 'PASS_REJECTED_FIRST_MOVE_REQUIRED'
        | 'PASS_REJECTED_MATCHING_TILE';
    } {
  if (room.status !== 'playing') {
    return { ok: false, code: 'ROUND_NOT_PLAYING' };
  }
  const currentSeat = room.seats[room.turnSlot];
  if (!currentSeat || currentSeat.uid !== uid) {
    return { ok: false, code: 'NOT_YOUR_TURN' };
  }
  const isOpeningMove = room.boardTiles.length === 0 || room.leftEnd === null || room.rightEnd === null;
  if (isOpeningMove) {
    return { ok: false, code: 'PASS_REJECTED_FIRST_MOVE_REQUIRED' };
  }
  const playable = getPlayableTileIds(handTiles, room.leftEnd, room.rightEnd, false);
  if (playable.length > 0) {
    return { ok: false, code: 'PASS_REJECTED_MATCHING_TILE' };
  }
  return { ok: true };
}

export async function createOnlineRoom(
  user: User,
  playerName: string,
  roomTitle: string,
  holdThreshold: 5 | 7 | 10,
  targetPoints = 100
): Promise<string> {
  const cleanName = playerName.trim().slice(0, 32) || user.displayName?.split(' ')[0] || 'Host';
  const cleanTitle = roomTitle.trim().slice(0, 80) || `${cleanName}'s Online Table`;

  for (let attempt = 0; attempt < 3; attempt++) {
    const roomId = generateRoomCode();
    const roomRef = doc(db, 'onlineRooms', roomId);
    try {
      const existingSnap = await getDoc(roomRef).catch(() => null);
      if (existingSnap && existingSnap.exists()) continue;

      const hostSeat: OnlineRoomSeat = {
        slotIndex: 0,
        uid: user.uid,
        name: cleanName,
        photoURL: (user.photoURL || '').slice(0, 500),
        isReady: true,
        tileCount: 0,
        totalPoints: 0,
        startCount: 0,
        mitCount: 0,
        holdCount: 0,
        lastAction: 'Host',
      };

      const payload: OnlineRoomRecord = {
        roomId,
        hostUid: user.uid,
        dealerUid: user.uid,
        dealerSlot: 0,
        roomTitle: cleanTitle,
        status: 'waiting',
        holdThreshold,
        targetPoints,
        roundNumber: 0,
        starterSlot: 0,
        turnSlot: 0,
        consecutivePasses: 0,
        leftEnd: null,
        rightEnd: null,
        lastPlayedBySlot: null,
        boardTiles: [],
        seats: [hostSeat],
        participantUids: [user.uid],
        pendingFourDoublesCount: 0,
        fourDoublesIgnoredUids: [],
        fourDoublesIgnoredNames: [],
        lastEvent: 'waiting',
        lastEventText: `${cleanName} created room ${roomId}`,
        pendingOutcome: null,
        revealedHands: {},
        roundHistory: [],
        isTieBreakerActive: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const batch = writeBatch(db);
      batch.set(roomRef, payload);
      await batch.commit();
      return roomId;
    } catch (err) {
      if (attempt === 2) {
        handleFirestoreError(err, OperationType.CREATE, `onlineRooms/${roomId}`);
      }
    }
  }
  throw new Error('Could not allocate an online room code.');
}

export async function joinOnlineRoom(
  user: User,
  rawRoomCode: string,
  playerName: string
): Promise<string> {
  const roomId = normalizeRoomCode(rawRoomCode);
  if (!roomId) throw new Error('Invalid room code.');
  const cleanName = playerName.trim().slice(0, 32) || user.displayName?.split(' ')[0] || 'Player';
  const roomRef = doc(db, 'onlineRooms', roomId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) {
        throw new Error('ROOM_NOT_FOUND');
      }
      const room = snap.data() as OnlineRoomRecord;
      if (room.participantUids.includes(user.uid)) {
        if (room.status === 'waiting') {
          const updatedSeats = room.seats.map((s) =>
            s.uid === user.uid ? { ...s, name: cleanName, isReady: true } : s
          );
          tx.update(roomRef, {
            seats: updatedSeats,
            participantUids: room.participantUids,
            lastEventText: `${cleanName} reconnected`,
            updatedAt: serverTimestamp(),
          });
        }
        return;
      }

      if (room.status !== 'waiting') {
        throw new Error('ROOM_ALREADY_STARTED');
      }
      if (room.participantUids.length >= 4 || room.seats.length >= 4) {
        throw new Error('ROOM_FULL');
      }

      const nextSlot = room.seats.length as 0 | 1 | 2 | 3;
      const newSeat: OnlineRoomSeat = {
        slotIndex: nextSlot,
        uid: user.uid,
        name: cleanName,
        photoURL: (user.photoURL || '').slice(0, 500),
        isReady: true,
        tileCount: 0,
        totalPoints: 0,
        startCount: 0,
        mitCount: 0,
        holdCount: 0,
        lastAction: 'Joined',
      };

      tx.update(roomRef, {
        seats: [...room.seats, newSeat],
        participantUids: [...room.participantUids, user.uid],
        lastEventText: `${cleanName} joined Seat ${nextSlot + 1}`,
        updatedAt: serverTimestamp(),
      });
    });
    return roomId;
  } catch (err) {
    if (
      err instanceof Error &&
      ['ROOM_NOT_FOUND', 'ROOM_ALREADY_STARTED', 'ROOM_FULL'].includes(err.message)
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `onlineRooms/${roomId}`);
  }
}

export async function toggleReadyInRoom(roomId: string, uid: string): Promise<void> {
  const roomRef = doc(db, 'onlineRooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = snap.data() as OnlineRoomRecord;
      if (room.status !== 'waiting') return;
      const target = room.seats.find((s) => s.uid === uid);
      if (!target) return;
      const nextReady = !target.isReady;
      const updatedSeats = room.seats.map((s) =>
        s.uid === uid
          ? { ...s, isReady: nextReady, lastAction: nextReady ? 'Ready' : 'Waiting' }
          : s
      );
      tx.update(roomRef, {
        seats: updatedSeats,
        participantUids: room.participantUids,
        lastEventText: `${target.name} is ${nextReady ? 'ready' : 'not ready'}`,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `onlineRooms/${roomId}`);
  }
}

export async function leaveOrCloseOnlineRoom(room: OnlineRoomRecord, uid: string): Promise<void> {
  const roomRef = doc(db, 'onlineRooms', room.roomId);
  try {
    if (room.hostUid === uid && room.status === 'waiting') {
      await deleteDoc(roomRef);
      return;
    }
    if (room.status === 'waiting') {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) return;
        const current = snap.data() as OnlineRoomRecord;
        if (current.status !== 'waiting') return;
        const leaving = current.seats.find((s) => s.uid === uid);
        const remainingSeats = current.seats
          .filter((s) => s.uid !== uid)
          .map((s, idx) => ({ ...s, slotIndex: idx as 0 | 1 | 2 | 3 }));
        const remainingUids = remainingSeats.map((s) => s.uid);
        tx.update(roomRef, {
          seats: remainingSeats,
          participantUids: remainingUids,
          lastEventText: `${leaving?.name || 'Player'} left the lobby`,
          updatedAt: serverTimestamp(),
        });
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `onlineRooms/${room.roomId}`);
  }
}

/**
 * Rules 1, 2, 3 & 5.2:
 * - Only current authorized dealer (`room.dealerUid`) can deal (`P1` in Round 1, MIT/HOLD winner in Round 2+).
 * - Private 7-tile hands written strictly to `/hands/{uid}` (zero exposure of opponent tiles on room doc or dealer memory).
 * - Automatically detects `0|0` holder as First Starter.
 * - Automatically checks 4+ doubles on all 4 hands BEFORE first move (`status = 'checking_doubles'`).
 */
export async function dealRoundInRoom(room: OnlineRoomRecord, actorUid: string): Promise<void> {
  if (room.dealerUid !== actorUid) {
    throw new Error('NOT_AUTHORIZED_DEALER');
  }
  if (room.seats.length !== 4) {
    throw new Error('NEED_4_PLAYERS');
  }
  if (room.status !== 'waiting' && room.status !== 'round_end') {
    throw new Error('DEAL_NOT_ALLOWED_NOW');
  }

  const nextRound = room.roundNumber + 1;
  const deck = shuffle28Tiles();
  const dealtHands: [string[], string[], string[], string[]] = [
    deck.slice(0, 7),
    deck.slice(7, 14),
    deck.slice(14, 21),
    deck.slice(21, 28),
  ];

  const starterSlot = findZeroZeroStarterSlot(dealtHands);
  const fourDoubleFlags = dealtHands.map((h) => hasFourDoubles(h));
  const pendingFourDoublesCount = fourDoubleFlags.filter(Boolean).length;
  const nextStatus = pendingFourDoublesCount > 0 ? 'checking_doubles' : 'playing';

  const updatedSeats: OnlineRoomSeat[] = room.seats.map((s, idx) => ({
    ...s,
    slotIndex: idx as 0 | 1 | 2 | 3,
    tileCount: 7,
    lastAction:
      nextStatus === 'checking_doubles'
        ? '7 Tiles'
        : idx === starterSlot
        ? '0|0 Starter'
        : '7 Tiles',
  }));

  try {
    const batch = writeBatch(db);
    for (let i = 0; i < 4; i++) {
      const seat = updatedSeats[i];
      const playerHas4D = fourDoubleFlags[i];
      const handRef = doc(db, 'onlineRooms', room.roomId, 'hands', seat.uid);
      const handPayload: OnlinePrivateHand = {
        roomId: room.roomId,
        uid: seat.uid,
        slotIndex: i as 0 | 1 | 2 | 3,
        roundNumber: nextRound,
        tiles: dealtHands[i],
        hasFourDoubles: playerHas4D,
        fourDoublesDecision: playerHas4D ? 'pending' : 'none',
        updatedAt: serverTimestamp(),
      };
      batch.set(handRef, handPayload);
    }

    const roomRef = doc(db, 'onlineRooms', room.roomId);
    batch.update(roomRef, {
      status: nextStatus,
      roundNumber: nextRound,
      starterSlot,
      turnSlot: starterSlot,
      consecutivePasses: 0,
      leftEnd: null,
      rightEnd: null,
      lastPlayedBySlot: null,
      boardTiles: [],
      seats: updatedSeats,
      pendingFourDoublesCount,
      fourDoublesIgnoredUids: [],
      fourDoublesIgnoredNames: [],
      lastEvent: 'dealt',
      lastEventText:
        nextStatus === 'checking_doubles'
          ? `Round ${nextRound} dealt · Validating hands before start`
          : `Round ${nextRound} dealt · ${updatedSeats[starterSlot].name} opens with 0|0`,
      pendingOutcome: null,
      revealedHands: {},
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `onlineRooms/${room.roomId}`);
  }
}

/**
 * Rule 5.2 – 5.5:
 * Post-deal, pre-first-move decision for any player holding >= 4 doubles.
 * - VOID: Cancels current deal immediately (0p all, zero private hand leak), keeps current dealerUid so they re-deal.
 * - IGNORE: Marks player's private hand decision='ignore' (never asks again this deal), preserves their 7 tiles,
 *   records IGNORE in room/history, and starts play once all pending 4-doubles holders finish deciding.
 */
export async function respondToFourDoublesInRoom(
  roomId: string,
  uid: string,
  decision: 'void' | 'ignore'
): Promise<void> {
  const roomRef = doc(db, 'onlineRooms', roomId);
  const handRef = doc(db, 'onlineRooms', roomId, 'hands', uid);

  try {
    await runTransaction(db, async (tx) => {
      const [roomSnap, handSnap] = await Promise.all([tx.get(roomRef), tx.get(handRef)]);
      if (!roomSnap.exists() || !handSnap.exists()) {
        throw new Error('ROOM_OR_HAND_NOT_FOUND');
      }
      const room = roomSnap.data() as OnlineRoomRecord;
      const hand = handSnap.data() as OnlinePrivateHand;

      if (room.status !== 'checking_doubles') return;
      if (hand.roundNumber !== room.roundNumber || !hand.hasFourDoubles || hand.fourDoublesDecision !== 'pending') {
        throw new Error('FOUR_DOUBLES_DECISION_NOT_PENDING');
      }

      const seat = room.seats.find((s) => s.uid === uid);
      if (!seat) {
        throw new Error('PLAYER_NOT_IN_ROOM');
      }

      if (decision === 'void') {
        tx.update(handRef, {
          fourDoublesDecision: 'void',
          updatedAt: serverTimestamp(),
        });

        const updatedSeats = room.seats.map((s) =>
          s.uid === uid ? { ...s, lastAction: '4D VOID' } : s
        );

        const roundSummary: OnlineRoomRoundSummary = {
          roundNumber: room.roundNumber,
          starterSlot: room.starterSlot,
          dealerSlot: room.dealerSlot,
          roundEvent: 'four_doubles',
          blockerSlot: null,
          mitSlot: null,
          pointsPerSlot: [0, 0, 0, 0],
          leftoverTilesPerSlot: [[], [], [], []],
          fourDoublesIgnoredUids: room.fourDoublesIgnoredUids || [],
          fourDoublesIgnoredNames: room.fourDoublesIgnoredNames || [],
          isTieBreaker: Boolean(room.isTieBreakerActive),
        };

        tx.update(roomRef, {
          status: 'round_end',
          pendingFourDoublesCount: 0,
          seats: updatedSeats,
          lastEvent: 'four_doubles',
          lastEventText: `Round ${room.roundNumber}: VOID (4 Doubles by ${seat.name})`,
          pendingOutcome: {
            type: 'four_doubles',
            actorSlot: seat.slotIndex,
            settled: true,
          },
          revealedHands: {},
          roundHistory: [...room.roundHistory, roundSummary],
          updatedAt: serverTimestamp(),
        });
        return;
      }

      // Decision === 'ignore'
      tx.update(handRef, {
        fourDoublesDecision: 'ignore',
        updatedAt: serverTimestamp(),
      });

      const nextIgnoredUids = room.fourDoublesIgnoredUids.includes(uid)
        ? room.fourDoublesIgnoredUids
        : [...room.fourDoublesIgnoredUids, uid];
      const nextIgnoredNames = (room.fourDoublesIgnoredNames || []).includes(seat.name)
        ? room.fourDoublesIgnoredNames || []
        : [...(room.fourDoublesIgnoredNames || []), seat.name];

      const nextPendingCount = Math.max(0, (room.pendingFourDoublesCount || 1) - 1);
      const allResolved = nextPendingCount === 0;

      const updatedSeats = room.seats.map((s, idx) => {
        if (s.uid === uid) {
          return {
            ...s,
            lastAction: allResolved && idx === room.starterSlot ? '0|0 Starter' : '4D Ignored',
          };
        }
        if (allResolved && idx === room.starterSlot) {
          return { ...s, lastAction: '0|0 Starter' };
        }
        return s;
      });

      const starterName = updatedSeats[room.starterSlot]?.name || 'Starter';
      tx.update(roomRef, {
        status: allResolved ? 'playing' : 'checking_doubles',
        pendingFourDoublesCount: nextPendingCount,
        fourDoublesIgnoredUids: nextIgnoredUids,
        fourDoublesIgnoredNames: nextIgnoredNames,
        seats: updatedSeats,
        lastEvent: 'four_doubles_ignore',
        lastEventText: allResolved
          ? `4-Doubles Ignored (${seat.name}) · ${starterName} opens with 0|0`
          : `${seat.name} chose IGNORE · Waiting hand check`,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    if (
      err instanceof Error &&
      ['ROOM_OR_HAND_NOT_FOUND', 'FOUR_DOUBLES_DECISION_NOT_PENDING', 'PLAYER_NOT_IN_ROOM'].includes(
        err.message
      )
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `onlineRooms/${roomId}`);
  }
}

export async function playTileInRoom(
  roomId: string,
  uid: string,
  tileId: string,
  side: 'left' | 'right'
): Promise<void> {
  const tile = getTileById(tileId);
  if (!tile) throw new Error('Invalid tile.');
  const roomRef = doc(db, 'onlineRooms', roomId);
  const handRef = doc(db, 'onlineRooms', roomId, 'hands', uid);

  try {
    await runTransaction(db, async (tx) => {
      const [roomSnap, handSnap] = await Promise.all([tx.get(roomRef), tx.get(handRef)]);
      if (!roomSnap.exists() || !handSnap.exists()) {
        throw new Error('Room or hand not found.');
      }
      const room = roomSnap.data() as OnlineRoomRecord;
      const hand = handSnap.data() as OnlinePrivateHand;

      if (room.status !== 'playing') {
        throw new Error('ROUND_NOT_PLAYING');
      }
      const currentSeat = room.seats[room.turnSlot];
      if (!currentSeat || currentSeat.uid !== uid) {
        throw new Error('NOT_YOUR_TURN');
      }
      if (!hand.tiles.includes(tileId)) {
        throw new Error('TILE_NOT_IN_HAND');
      }

      const isOpeningMove = room.boardTiles.length === 0 || room.leftEnd === null || room.rightEnd === null;
      if (isOpeningMove && tileId !== '0-0') {
        throw new Error('FIRST_MOVE_MUST_BE_0_0');
      }

      const validSides = getPlayableSides(tileId, room.leftEnd, room.rightEnd, isOpeningMove);
      if (validSides.length === 0) {
        throw new Error('TILE_DOES_NOT_MATCH');
      }
      const chosenSide: 'left' | 'right' = validSides.includes(side) ? side : validSides[0];

      let nextLeftEnd: number;
      let nextRightEnd: number;
      let placement: BoardDominoPlacement;
      let nextBoardTiles: BoardDominoPlacement[];

      if (isOpeningMove) {
        nextLeftEnd = tile.a;
        nextRightEnd = tile.b;
        placement = {
          tileId: tile.id,
          a: tile.a,
          b: tile.b,
          leftFace: tile.a,
          rightFace: tile.b,
          playedBySlot: currentSeat.slotIndex,
          isDouble: tile.isDouble,
        };
        nextBoardTiles = [placement];
      } else if (chosenSide === 'left') {
        const matchEnd = room.leftEnd!;
        const leftFace = tile.b === matchEnd ? tile.a : tile.b;
        const rightFace = tile.b === matchEnd ? tile.b : tile.a;
        nextLeftEnd = leftFace;
        nextRightEnd = room.rightEnd!;
        placement = {
          tileId: tile.id,
          a: tile.a,
          b: tile.b,
          leftFace,
          rightFace,
          playedBySlot: currentSeat.slotIndex,
          isDouble: tile.isDouble,
        };
        nextBoardTiles = [placement, ...room.boardTiles];
      } else {
        const matchEnd = room.rightEnd!;
        const leftFace = tile.a === matchEnd ? tile.a : tile.b;
        const rightFace = tile.a === matchEnd ? tile.b : tile.a;
        nextLeftEnd = room.leftEnd!;
        nextRightEnd = rightFace;
        placement = {
          tileId: tile.id,
          a: tile.a,
          b: tile.b,
          leftFace,
          rightFace,
          playedBySlot: currentSeat.slotIndex,
          isDouble: tile.isDouble,
        };
        nextBoardTiles = [...room.boardTiles, placement];
      }

      const remainingTiles = hand.tiles.filter((id) => id !== tileId);
      const isMit = remainingTiles.length === 0;
      const nextTurnSlot = ((room.turnSlot + 1) % 4) as 0 | 1 | 2 | 3;

      const updatedSeats = room.seats.map((s) =>
        s.uid === uid
          ? {
              ...s,
              startCount: isOpeningMove ? s.startCount + 1 : s.startCount,
              tileCount: remainingTiles.length,
              lastAction: isMit ? 'MIT!' : `Played ${formatTileLabel(tileId)}`,
            }
          : s
      );

      tx.update(handRef, {
        tiles: remainingTiles,
        updatedAt: serverTimestamp(),
      });

      if (isMit) {
        tx.update(roomRef, {
          status: 'round_end',
          turnSlot: currentSeat.slotIndex,
          consecutivePasses: 0,
          leftEnd: nextLeftEnd,
          rightEnd: nextRightEnd,
          lastPlayedBySlot: currentSeat.slotIndex,
          boardTiles: nextBoardTiles,
          seats: updatedSeats,
          lastEvent: 'mit',
          lastEventText: `${currentSeat.name} finished with ${formatTileLabel(tileId)} — MIT!`,
          pendingOutcome: {
            type: 'mit',
            actorSlot: currentSeat.slotIndex,
            settled: false,
          },
          revealedHands: {
            [String(currentSeat.slotIndex)]: [],
          },
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(roomRef, {
          turnSlot: nextTurnSlot,
          consecutivePasses: 0,
          leftEnd: nextLeftEnd,
          rightEnd: nextRightEnd,
          lastPlayedBySlot: currentSeat.slotIndex,
          boardTiles: nextBoardTiles,
          seats: updatedSeats,
          lastEvent: 'play',
          lastEventText: `${currentSeat.name} played ${formatTileLabel(tileId)}`,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    if (
      err instanceof Error &&
      [
        'ROUND_NOT_PLAYING',
        'NOT_YOUR_TURN',
        'TILE_NOT_IN_HAND',
        'FIRST_MOVE_MUST_BE_0_0',
        'TILE_DOES_NOT_MATCH',
      ].includes(err.message)
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `onlineRooms/${roomId}`);
  }
}

/**
 * Rule 4: Backend Transaction Validation on Pass.
 * Fetches caller's private hand inside `runTransaction` and REJECTS pass if caller holds
 * any matching playable tile (or if 0|0 opening move has not yet been played).
 */
export async function passTurnInRoom(roomId: string, uid: string): Promise<void> {
  const roomRef = doc(db, 'onlineRooms', roomId);
  const handRef = doc(db, 'onlineRooms', roomId, 'hands', uid);
  try {
    await runTransaction(db, async (tx) => {
      const [roomSnap, handSnap] = await Promise.all([tx.get(roomRef), tx.get(handRef)]);
      if (!roomSnap.exists() || !handSnap.exists()) {
        throw new Error('ROOM_OR_HAND_NOT_FOUND');
      }
      const room = roomSnap.data() as OnlineRoomRecord;
      const hand = handSnap.data() as OnlinePrivateHand;

      const check = validatePassAction(room, uid, hand.tiles);
      if (!check.ok) {
        throw new Error(check.code);
      }

      const currentSeat = room.seats[room.turnSlot];
      const nextPasses = room.consecutivePasses + 1;
      const updatedSeats = room.seats.map((s) =>
        s.uid === uid ? { ...s, lastAction: 'Pass' } : s
      );

      if (nextPasses >= 4) {
        const blockerSlot = (room.lastPlayedBySlot ?? room.turnSlot) as 0 | 1 | 2 | 3;
        const blockerName = room.seats[blockerSlot]?.name || 'Player';
        tx.update(roomRef, {
          status: 'round_end',
          consecutivePasses: 4,
          seats: updatedSeats,
          lastEvent: 'void',
          lastEventText: `Board Blocked (4 Passes) · Checking ${blockerName}'s Hold`,
          pendingOutcome: {
            type: 'block',
            actorSlot: blockerSlot,
            settled: false,
          },
          revealedHands: {},
          updatedAt: serverTimestamp(),
        });
      } else {
        const nextTurnSlot = ((room.turnSlot + 1) % 4) as 0 | 1 | 2 | 3;
        tx.update(roomRef, {
          turnSlot: nextTurnSlot,
          consecutivePasses: nextPasses,
          seats: updatedSeats,
          lastEvent: 'pass',
          lastEventText: `${currentSeat.name} passed (${nextPasses}/4)`,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    if (
      err instanceof Error &&
      [
        'ROOM_OR_HAND_NOT_FOUND',
        'ROUND_NOT_PLAYING',
        'NOT_YOUR_TURN',
        'PASS_REJECTED_FIRST_MOVE_REQUIRED',
        'PASS_REJECTED_MATCHING_TILE',
      ].includes(err.message)
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `onlineRooms/${roomId}`);
  }
}

export async function submitHandRevealAndSettle(
  roomId: string,
  uid: string,
  tiles: string[]
): Promise<void> {
  const roomRef = doc(db, 'onlineRooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = snap.data() as OnlineRoomRecord;
      if (room.status !== 'round_end' || !room.pendingOutcome || room.pendingOutcome.settled) {
        return;
      }

      const seat = room.seats.find((s) => s.uid === uid);
      if (!seat) return;

      const currentRevealed: Record<string, string[]> = { ...(room.revealedHands || {}) };
      const slotKey = String(seat.slotIndex);
      if (!currentRevealed[slotKey]) {
        currentRevealed[slotKey] = tiles;
      }

      const allFourRevealed = ['0', '1', '2', '3'].every((k) => Array.isArray(currentRevealed[k]));
      if (!allFourRevealed) {
        tx.update(roomRef, {
          revealedHands: currentRevealed,
          updatedAt: serverTimestamp(),
        });
        return;
      }

      const rawPoints: [number, number, number, number] = [0, 1, 2, 3].map((i) =>
        calculateTilesPoints(currentRevealed[String(i)] || [])
      ) as [number, number, number, number];
      const leftoverTilesPerSlot = [0, 1, 2, 3].map(
        (i) => currentRevealed[String(i)] || []
      ) as [string[], string[], string[], string[]];

      let roundEvent: OnlineRoomRoundSummary['roundEvent'] = 'void';
      let mitSlot: 0 | 1 | 2 | 3 | null = null;
      let blockerSlot: 0 | 1 | 2 | 3 | null = null;
      let pointsPerSlot: [number, number, number, number] = [0, 0, 0, 0];
      let summaryText = '';

      if (room.pendingOutcome.type === 'mit') {
        roundEvent = 'mit';
        mitSlot = room.pendingOutcome.actorSlot;
        pointsPerSlot = rawPoints.map((pts, idx) => (idx === mitSlot ? 0 : pts)) as [
          number,
          number,
          number,
          number,
        ];
        summaryText = `Round ${room.roundNumber}: ${room.seats[mitSlot].name} MIT! (${room.seats[mitSlot].name} deals next)`;
      } else if (room.pendingOutcome.type === 'block') {
        blockerSlot = room.pendingOutcome.actorSlot;
        const blockerPts = rawPoints[blockerSlot];
        if (blockerPts <= room.holdThreshold) {
          roundEvent = 'hold';
          pointsPerSlot = rawPoints;
          summaryText = `Round ${room.roundNumber}: ${room.seats[blockerSlot].name} HOLD (${blockerPts}p ≤ ${room.holdThreshold} · deals next)`;
        } else {
          roundEvent = 'void';
          pointsPerSlot = [0, 0, 0, 0];
          summaryText = `Round ${room.roundNumber}: VOID (${room.seats[blockerSlot].name} had ${blockerPts}p > ${room.holdThreshold})`;
        }
      } else {
        roundEvent = 'four_doubles';
        pointsPerSlot = [0, 0, 0, 0];
        summaryText = `Round ${room.roundNumber}: VOID (4 Doubles)`;
      }

      // Rule 1: Transfer next-deal distribution power automatically to MIT / HOLD winner
      const nextDealer = resolveNextDealerOnSettlement(
        room.seats,
        room.dealerUid,
        room.dealerSlot,
        { roundEvent, mitSlot, blockerSlot }
      );

      const updatedSeats: OnlineRoomSeat[] = room.seats.map((s, idx) => ({
        ...s,
        totalPoints: s.totalPoints + pointsPerSlot[idx],
        mitCount: roundEvent === 'mit' && idx === mitSlot ? s.mitCount + 1 : s.mitCount,
        holdCount: roundEvent === 'hold' && idx === blockerSlot ? s.holdCount + 1 : s.holdCount,
        lastAction:
          roundEvent === 'mit' && idx === mitSlot
            ? 'MIT (0p)'
            : roundEvent === 'hold' && idx === blockerSlot
            ? `HOLD (+${pointsPerSlot[idx]}p)`
            : `+${pointsPerSlot[idx]}p`,
      }));

      const roundSummary: OnlineRoomRoundSummary = {
        roundNumber: room.roundNumber,
        starterSlot: room.starterSlot,
        dealerSlot: nextDealer.dealerSlot,
        roundEvent,
        blockerSlot,
        mitSlot,
        pointsPerSlot,
        leftoverTilesPerSlot,
        fourDoublesIgnoredUids: room.fourDoublesIgnoredUids || [],
        fourDoublesIgnoredNames: room.fourDoublesIgnoredNames || [],
        isTieBreaker: Boolean(room.isTieBreakerActive),
      };

      const target = room.targetPoints || 100;
      const anyReachedTarget = updatedSeats.some((s) => s.totalPoints >= target);
      const sorted = [...updatedSeats].sort((a, b) => a.totalPoints - b.totalPoints);
      const tieForFirst = sorted[0].totalPoints === sorted[1].totalPoints;
      const tieForSecond = sorted[1].totalPoints === sorted[2].totalPoints;
      const isCompleted = anyReachedTarget && !tieForFirst && !tieForSecond;
      const isTieBreakerActive = anyReachedTarget && (tieForFirst || tieForSecond);
      const winnerNames = isCompleted ? [sorted[0].name, sorted[1].name] : [];

      tx.update(roomRef, {
        status: isCompleted ? 'completed' : 'round_end',
        dealerUid: nextDealer.dealerUid,
        dealerSlot: nextDealer.dealerSlot,
        seats: updatedSeats,
        revealedHands: currentRevealed,
        pendingOutcome: { ...room.pendingOutcome, settled: true },
        roundHistory: [...room.roundHistory, roundSummary],
        lastEvent: isCompleted ? 'match_complete' : roundEvent,
        lastEventText: isCompleted
          ? `Match Finished! Winners: ${winnerNames.join(' & ')}`
          : summaryText,
        winnerNames,
        isTieBreakerActive,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `onlineRooms/${roomId}`);
  }
}

export function subscribeOnlineRoom(
  roomId: string,
  onRoom: (room: OnlineRoomRecord | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const ref = doc(db, 'onlineRooms', roomId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onRoom(null);
        return;
      }
      onRoom(snap.data() as OnlineRoomRecord);
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.GET, `onlineRooms/${roomId}`);
    }
  );
}

export function subscribeMyPrivateHand(
  roomId: string,
  uid: string,
  onHand: (hand: OnlinePrivateHand | null) => void
): () => void {
  const ref = doc(db, 'onlineRooms', roomId, 'hands', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onHand(null);
        return;
      }
      onHand(snap.data() as OnlinePrivateHand);
    },
    (err) => {
      console.warn('Private hand listener warning:', err.message);
    }
  );
}

export function subscribeMyActiveOnlineRooms(
  uid: string,
  onRooms: (rooms: OnlineRoomRecord[]) => void
): () => void {
  const q = query(
    collection(db, 'onlineRooms'),
    where('participantUids', 'array-contains', uid),
    limit(10)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as OnlineRoomRecord)
        .filter((r) => r.status !== 'completed');
      onRooms(list);
    },
    () => {
      onRooms([]);
    }
  );
}

export async function clearRoomSignalsForUser(roomId: string, uid: string): Promise<void> {
  void roomId;
  void uid;
}

export function convertOnlineRoomToMatchRecord(
  room: OnlineRoomRecord,
  ownerUid: string
): MatchRecord {
  const today = getLocalIsoDateString();
  const nowIso = new Date().toISOString();
  const players = ([0, 1, 2, 3] as const).map((slotIndex) => {
    const seat = room.seats[slotIndex];
    return {
      slotIndex,
      playerId: seat?.uid || `online_p_${slotIndex + 1}`,
      playerName: seat?.name || `Player ${slotIndex + 1}`,
      startCount: 0,
      mitCount: 0,
      holdCount: 0,
      totalPoints: 0,
      rank: 0,
      rankingPoints: 10.0,
      isOut: false,
    };
  }) as MatchRecord['players'];

  const ignoredNotes: string[] = [];
  const rounds: MatchRound[] = room.roundHistory.map((r) => {
    if (r.fourDoublesIgnoredNames && r.fourDoublesIgnoredNames.length > 0) {
      ignoredNotes.push(`R${r.roundNumber} 4D-Ignore: ${r.fourDoublesIgnoredNames.join(', ')}`);
    }

    const cells = ([0, 1, 2, 3] as const).map((idx): RoundCell => {
      const isStarter = idx === r.starterSlot;
      const isBlocker = r.blockerSlot === idx && r.roundEvent === 'hold';
      const isMit = r.mitSlot === idx && r.roundEvent === 'mit';
      return {
        points: r.pointsPerSlot[idx] ?? 0,
        selectedTiles: r.leftoverTilesPerSlot[idx] || [],
        eventType: isMit
          ? 'mit'
          : isBlocker
          ? 'hold'
          : r.roundEvent === 'void' || r.roundEvent === 'four_doubles'
          ? r.roundEvent
          : 'normal',
        isStarter,
        isBlocker,
        isEntered: true,
      };
    }) as [RoundCell, RoundCell, RoundCell, RoundCell];

    return {
      roundNumber: r.roundNumber,
      starterIndex: r.starterSlot,
      blockerIndex: r.blockerSlot ?? null,
      mitPlayerIndex: r.mitSlot ?? null,
      roundEvent: r.roundEvent,
      finalStatus:
        r.roundEvent === 'mit'
          ? 'ended_by_mit'
          : r.roundEvent === 'hold'
          ? 'ended_by_hold'
          : 'void',
      isTieBreaker: r.isTieBreaker,
      cells,
      timestamp: nowIso,
    };
  });

  const baseLabel = `Online Room ${room.roomId} · ${room.roomTitle}`;
  const scheduleLabel =
    ignoredNotes.length > 0
      ? `${baseLabel} · ${ignoredNotes.join(' | ')}`.slice(0, 158)
      : baseLabel.slice(0, 158);

  const baseMatch: MatchRecord = {
    matchId: `online_${room.roomId}`,
    userId: ownerUid,
    matchType: 'individual',
    matchDate: today,
    matchTitle: players.map((p) => p.playerName).join(' vs '),
    scheduleLabel,
    isGrandFinale: false,
    targetPoints: room.targetPoints || 100,
    holdThreshold: room.holdThreshold,
    currentStatus: room.status === 'completed' ? 'completed' : 'live',
    players,
    rounds,
    draftCells: [createEmptyCell(), createEmptyCell(), createEmptyCell(), createEmptyCell()],
    currentStarterIndex: room.starterSlot,
    awaitingNextStart: false,
    isTieBreakerActive: Boolean(room.isTieBreakerActive),
    viewerCount: 4,
    corrections: [],
    startTime: nowIso,
    endTime: room.status === 'completed' ? nowIso : undefined,
    updatedAtIso: nowIso,
  };

  const evaluated = evaluateMatchState(baseMatch);
  return {
    ...baseMatch,
    players: evaluated.players,
    isTieBreakerActive: evaluated.isTieBreakerActive,
    currentStatus: evaluated.isCompleted ? 'completed' : baseMatch.currentStatus,
    finalResults: evaluated.finalResults,
  };
}
