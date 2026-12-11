import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  deriveRoundFinalStatus,
  findDuplicateTilesInDraft,
  formatDuplicateTileAlert,
  getActiveRoundEndingState,
  validateRoundSubmission,
} from '../engine/scoringEngine';
import {
  AuditLogEntry,
  LiveShareSnapshot,
  MatchRecord,
  TournamentRecord,
  UserSettings,
} from '../types/domino';
import { db, handleFirestoreError, OperationType } from './firebase';

export const BOOTSTRAP_ADMIN_EMAIL = 'momrejalisha.mas@gmail.com';

export function isUserAdmin(user: User | null): boolean {
  if (!user) return false;
  return Boolean(user.emailVerified) && user.email === BOOTSTRAP_ADMIN_EMAIL;
}

export async function ensureUserProfileInFirestore(user: User): Promise<'admin' | 'user'> {
  const userRef = doc(db, 'users', user.uid);
  const role: 'admin' | 'user' =
    user.email === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified ? 'admin' : 'user';

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        name: (user.displayName || user.email?.split('@')[0] || 'Player').slice(0, 120),
        email: (user.email || 'user@dominospittu.local').slice(0, 180),
        photoURL: (user.photoURL || '').slice(0, 500),
        role,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        userRef,
        {
          name: (user.displayName || snap.data()?.name || 'Player').slice(0, 120),
          photoURL: (user.photoURL || snap.data()?.photoURL || '').slice(0, 500),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }
  return role;
}

const matchCreatedAtCache = new Map<string, unknown>();

export async function syncMatchToFirestore(user: User, match: MatchRecord): Promise<void> {
  const path = `matches/${match.matchId}`;
  try {
    // Defense-in-depth validation: never persist conflicting MIT+HOLD or duplicate round tiles to Firestore
    const draftEnding = getActiveRoundEndingState(match.draftCells);
    if (draftEnding.mitSlot !== null && draftEnding.holdSlot !== null) {
      throw new Error('Validation blocked: MIT and HOLD cannot coexist in the same round.');
    }
    const draftDuplicate = findDuplicateTilesInDraft(match.draftCells, match.players);
    if (draftDuplicate) {
      throw new Error(formatDuplicateTileAlert(draftDuplicate, 'en'));
    }
    for (const round of match.rounds) {
      const check = validateRoundSubmission(round.cells, round.roundEvent, match.players, 'en', {
        allowLegacyNormal: true,
        holdThreshold: match.holdThreshold,
      });
      if (!check.ok) {
        throw new Error(check.reason);
      }
    }

    const ref = doc(db, 'matches', match.matchId);
    let createdAtValue = matchCreatedAtCache.get(match.matchId);
    if (!createdAtValue) {
      const snap = await getDoc(ref);
      createdAtValue = snap.exists() ? snap.data().createdAt : serverTimestamp();
      if (snap.exists()) {
        matchCreatedAtCache.set(match.matchId, createdAtValue);
      }
    }
    const normalizedRounds = match.rounds.slice(-200).map((r) => ({
      ...r,
      finalStatus: r.finalStatus || deriveRoundFinalStatus(r.roundEvent),
    }));
    const payload = {
      matchId: match.matchId,
      userId: user.uid,
      matchType: match.matchType,
      matchDate: match.matchDate.slice(0, 40),
      scheduleLabel: match.scheduleLabel.slice(0, 160),
      tournamentId: (match.tournamentId || '').slice(0, 128),
      fixtureId: (match.fixtureId || '').slice(0, 128),
      isGrandFinale: Boolean(match.isGrandFinale),
      players: match.players.map((p) => ({
        slotIndex: p.slotIndex,
        playerId: p.playerId,
        playerName: p.playerName.slice(0, 80),
        groupName: p.groupName || '',
        teamId: p.teamId || '',
        teamName: p.teamName || '',
        startCount: p.startCount,
        mitCount: p.mitCount,
        holdCount: p.holdCount,
        totalPoints: p.totalPoints,
        rank: p.rank,
        rankingPoints: p.rankingPoints,
        isOut: p.isOut,
      })),
      rounds: normalizedRounds,
      draftCells: match.draftCells.map((c) => ({
        points: c.points,
        selectedTiles: c.selectedTiles.slice(0, 28),
        eventType: c.eventType,
        isStarter: Boolean(c.isStarter),
        isBlocker: Boolean(c.isBlocker),
        isEntered: Boolean(c.isEntered),
      })),
      currentStarterIndex: match.currentStarterIndex,
      awaitingNextStart: Boolean(match.awaitingNextStart),
      targetPoints: Math.min(1000, Math.max(10, match.targetPoints || 100)),
      holdThreshold: ([5, 7, 10].includes(match.holdThreshold) ? match.holdThreshold : 7) as 5 | 7 | 10,
      currentStatus: match.currentStatus,
      startTime: (match.startTime || '').slice(0, 64),
      endTime: (match.endTime || '').slice(0, 64),
      ...(match.finalResults ? { finalResults: match.finalResults } : {}),
      createdAt: createdAtValue,
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteMatchFromFirestore(matchId: string): Promise<void> {
  const path = `matches/${matchId}`;
  try {
    await deleteDoc(doc(db, 'matches', matchId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncTournamentToFirestore(
  user: User,
  tournament: TournamentRecord
): Promise<void> {
  const path = `tournaments/${tournament.tournamentId}`;
  try {
    const ref = doc(db, 'tournaments', tournament.tournamentId);
    const snap = await getDoc(ref);
    await setDoc(ref, {
      tournamentId: tournament.tournamentId,
      userId: user.uid,
      tournamentName: tournament.tournamentName.slice(0, 140),
      tournamentType: tournament.tournamentType,
      totalTeams: tournament.totalTeams,
      totalPlayers: tournament.totalPlayers,
      status: tournament.status,
      rosterLocked: tournament.rosterLocked,
      grandFinalTarget: tournament.grandFinalTarget,
      rulesConfig: {
        ...tournament.rulesConfig,
        slots: tournament.slots,
        fixtures: tournament.fixtures,
        currentStage: tournament.currentStage,
        registrationOpen: tournament.registrationOpen,
        activeSlotNumbersStage1: tournament.activeSlotNumbersStage1,
        activeSlotNumbersStage2: tournament.activeSlotNumbersStage2,
        activeSlotNumbersStage3: tournament.activeSlotNumbersStage3,
        finalistSlotNumbers: tournament.finalistSlotNumbers,
      },
      startDate: tournament.startDate.slice(0, 40),
      endDate: (tournament.endDate || '').slice(0, 40),
      champion: (tournament.champion || '').slice(0, 120),
      runnerUp: (tournament.runnerUp || '').slice(0, 120),
      createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncSettingsToFirestore(
  user: User,
  settings: UserSettings
): Promise<void> {
  const path = `settings/${user.uid}`;
  try {
    await setDoc(doc(db, 'settings', user.uid), {
      userId: user.uid,
      language: settings.language,
      theme: settings.theme,
      wallpaper: settings.wallpaper,
      wallpaperOpacity: Math.min(70, Math.max(15, settings.wallpaperOpacity)),
      sound: settings.sound,
      vibration: settings.vibration,
      holdThreshold: settings.holdThreshold,
      adminUpiId: settings.adminUpiId.slice(0, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function publishLiveShareSnapshot(
  user: User,
  match: MatchRecord,
  isPublic = true
): Promise<string> {
  const shareId = match.liveShareId || `live_${match.matchId}`;
  const path = `liveShares/${shareId}`;
  try {
    await setDoc(doc(db, 'liveShares', shareId), {
      shareId,
      ownerId: user.uid,
      matchId: match.matchId,
      matchTitle: (match.matchTitle || match.scheduleLabel || 'Live Match').slice(0, 160),
      matchType: match.matchType,
      roundNumber: Math.max(1, match.rounds.length + (match.currentStatus === 'completed' ? 0 : 1)),
      status: match.currentStatus === 'completed' ? 'completed' : 'live',
      isPublic,
      viewerCount: match.viewerCount || 1,
      players: match.players.map((p) => ({
        slotIndex: p.slotIndex,
        playerName: p.playerName.slice(0, 80),
        totalPoints: p.totalPoints,
        rank: p.rank,
        mitCount: p.mitCount,
        holdCount: p.holdCount,
        startCount: p.startCount,
        isCurrentStarter: p.slotIndex === match.currentStarterIndex,
        teamName: p.teamName || '',
      })),
      updatedAt: serverTimestamp(),
    });
    return shareId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function writeAuditLogToFirestore(
  user: User,
  entry: AuditLogEntry
): Promise<void> {
  const path = `auditLogs/${entry.auditId}`;
  try {
    await setDoc(doc(db, 'auditLogs', entry.auditId), {
      auditId: entry.auditId,
      userId: user.uid,
      actorUid: user.uid,
      action: entry.action.slice(0, 100),
      targetPath: entry.targetPath.slice(0, 200),
      summary: entry.summary.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribePublicLiveShares(
  onData: (shares: LiveShareSnapshot[]) => void
): () => void {
  const q = query(collection(db, 'liveShares'), where('isPublic', '==', true));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: LiveShareSnapshot[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          shareId: data.shareId,
          ownerId: data.ownerId,
          matchId: data.matchId,
          matchTitle: data.matchTitle,
          matchType: data.matchType,
          roundNumber: data.roundNumber,
          status: data.status,
          isPublic: data.isPublic,
          viewerCount: data.viewerCount || 1,
          players: data.players || [],
          updatedAtIso: data.updatedAt?.toDate ? data.updatedAt.toDate().toISOString() : new Date().toISOString(),
        };
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'liveShares');
    }
  );
}

export function subscribeSingleLiveShare(
  shareId: string,
  onData: (share: LiveShareSnapshot | null) => void
): () => void {
  const path = `liveShares/${shareId}`;
  return onSnapshot(
    doc(db, 'liveShares', shareId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      onData({
        shareId: data.shareId,
        ownerId: data.ownerId,
        matchId: data.matchId,
        matchTitle: data.matchTitle,
        matchType: data.matchType,
        roundNumber: data.roundNumber,
        status: data.status,
        isPublic: data.isPublic,
        viewerCount: data.viewerCount || 1,
        players: data.players || [],
        updatedAtIso: data.updatedAt?.toDate ? data.updatedAt.toDate().toISOString() : new Date().toISOString(),
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeUserMatches(
  userId: string,
  onData: (matches: Partial<MatchRecord>[]) => void
): () => void {
  const q = query(collection(db, 'matches'), where('userId', '==', userId));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => {
        const data = d.data();
        const updatedAtIso = data.updatedAt?.toDate
          ? data.updatedAt.toDate().toISOString()
          : typeof data.updatedAtIso === 'string'
          ? data.updatedAtIso
          : new Date(0).toISOString();
        return {
          ...(data as Partial<MatchRecord>),
          updatedAtIso,
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'matches');
    }
  );
}

export async function wipeUserCloudData(user: User): Promise<void> {
  const queries = [
    query(collection(db, 'matches'), where('userId', '==', user.uid)),
    query(collection(db, 'tournaments'), where('userId', '==', user.uid)),
    query(collection(db, 'liveShares'), where('ownerId', '==', user.uid)),
  ];

  for (const q of queries) {
    try {
      const snap = await getDocs(q);
      await Promise.all(
        snap.docs.map((d) =>
          deleteDoc(d.ref).catch(() => {
            // Skip individual permission/offline errors gracefully
          })
        )
      );
    } catch {
      // Ignore offline/network failures during reset cleanup
    }
  }
}
