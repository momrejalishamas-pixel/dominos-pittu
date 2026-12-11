import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  Check,
  Copy,
  Crown,
  DoorOpen,
  Link2,
  LogIn,
  Mic,
  MicOff,
  Play,
  Plus,
  RotateCcw,
  Share2,
  ShieldAlert,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  calculateTilesPoints,
  formatTileLabel,
  getTileById,
} from '../../engine/scoringEngine';
import { useRoomVoiceChat } from '../../hooks/useRoomVoiceChat';
import {
  convertOnlineRoomToMatchRecord,
  createOnlineRoom,
  dealRoundInRoom,
  getPlayableSides,
  getPlayableTileIds,
  joinOnlineRoom,
  leaveOrCloseOnlineRoom,
  normalizeRoomCode,
  passTurnInRoom,
  playTileInRoom,
  respondToFourDoublesInRoom,
  subscribeMyActiveOnlineRooms,
  subscribeMyPrivateHand,
  subscribeOnlineRoom,
  submitHandRevealAndSettle,
  toggleReadyInRoom,
} from '../../services/onlineRoomService';
import {
  BoardDominoPlacement,
  Language,
  MatchRecord,
  OnlinePrivateHand,
  OnlineRoomRecord,
} from '../../types/domino';
import { getShareableOrigin } from '../../utils/shareUrl';
import { DominoTileSvg } from '../common/DominoTileSvg';

interface OnlineFriendlyRoomViewProps {
  language: Language;
  user: User | null;
  defaultHoldThreshold: 5 | 7 | 10;
  initialRoomCode?: string | null;
  onRequestGoogleSignIn: () => Promise<void>;
  onSaveCompletedOnlineMatch: (match: MatchRecord) => void;
  onNotify: (msg: string) => void;
  onTileTapSound?: () => void;
  onRoundEndSound?: () => void;
  onVictorySound?: () => void;
}

const MINI_PIP_COORDS: Record<number, [number, number][]> = {
  0: [],
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

const MiniBoardDomino: React.FC<{ piece: BoardDominoPlacement; isLatest?: boolean }> = ({
  piece,
  isLatest = false,
}) => {
  if (piece.isDouble) {
    return (
      <div
        className={`shrink-0 rounded-md p-0.5 transition-transform ${
          isLatest ? 'ring-2 ring-amber-400 scale-105' : ''
        }`}
        title={`${piece.leftFace}|${piece.rightFace}`}
      >
        <svg viewBox="0 0 100 180" className="w-5 h-9 sm:w-6 sm:h-11 drop-shadow-sm">
          <rect
            x="3"
            y="3"
            width="94"
            height="174"
            rx="14"
            fill="#FFFDF6"
            stroke={isLatest ? '#F59E0B' : '#CBD5E1'}
            strokeWidth="5"
          />
          <line x1="14" y1="90" x2="86" y2="90" stroke="#1E293B" strokeWidth="5" strokeLinecap="round" />
          {(MINI_PIP_COORDS[piece.leftFace] || []).map(([cx, cy], idx) => (
            <circle key={`t-${idx}`} cx={cx} cy={cy * 0.85} r="8.5" fill="#0F172A" />
          ))}
          <g transform="translate(0, 92)">
            {(MINI_PIP_COORDS[piece.rightFace] || []).map(([cx, cy], idx) => (
              <circle key={`b-${idx}`} cx={cx} cy={cy * 0.85} r="8.5" fill="#0F172A" />
            ))}
          </g>
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`shrink-0 rounded-md p-0.5 transition-transform ${
        isLatest ? 'ring-2 ring-amber-400 scale-105' : ''
      }`}
      title={`${piece.leftFace}|${piece.rightFace}`}
    >
      <svg viewBox="0 0 180 100" className="w-9 h-5 sm:w-11 sm:h-6 drop-shadow-sm">
        <rect
          x="3"
          y="3"
          width="174"
          height="94"
          rx="14"
          fill="#FFFDF6"
          stroke={isLatest ? '#F59E0B' : '#CBD5E1'}
          strokeWidth="5"
        />
        <line x1="90" y1="14" x2="90" y2="86" stroke="#1E293B" strokeWidth="5" strokeLinecap="round" />
        {(MINI_PIP_COORDS[piece.leftFace] || []).map(([cx, cy], idx) => (
          <circle key={`l-${idx}`} cx={cx * 0.85} cy={cy} r="8.5" fill="#0F172A" />
        ))}
        <g transform="translate(92, 0)">
          {(MINI_PIP_COORDS[piece.rightFace] || []).map(([cx, cy], idx) => (
            <circle key={`r-${idx}`} cx={cx * 0.85} cy={cy} r="8.5" fill="#0F172A" />
          ))}
        </g>
      </svg>
    </div>
  );
};

export const OnlineFriendlyRoomView: React.FC<OnlineFriendlyRoomViewProps> = ({
  language,
  user,
  defaultHoldThreshold,
  initialRoomCode,
  onRequestGoogleSignIn,
  onSaveCompletedOnlineMatch,
  onNotify,
  onTileTapSound,
  onRoundEndSound,
  onVictorySound,
}) => {
  const bn = language === 'bn';
  const [playerName, setPlayerName] = useState(
    () => user?.displayName?.split(' ')[0] || 'Player'
  );
  const [roomTitle, setRoomTitle] = useState('');
  const [holdRule, setHoldRule] = useState<5 | 7 | 10>(defaultHoldThreshold);
  const [joinCodeInput, setJoinCodeInput] = useState(() =>
    initialRoomCode ? normalizeRoomCode(initialRoomCode) : ''
  );

  const [activeRoomId, setActiveRoomId] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem('dp_active_online_room_v1') || null;
    } catch {
      return null;
    }
  });
  const [room, setRoom] = useState<OnlineRoomRecord | null>(null);
  const [myHand, setMyHand] = useState<OnlinePrivateHand | null>(null);
  const [myRooms, setMyRooms] = useState<OnlineRoomRecord[]>([]);

  useEffect(() => {
    try {
      if (activeRoomId) {
        window.localStorage.setItem('dp_active_online_room_v1', activeRoomId);
      } else {
        window.localStorage.removeItem('dp_active_online_room_v1');
      }
    } catch {
      // Ignore storage errors
    }
  }, [activeRoomId]);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [passWarningOpen, setPassWarningOpen] = useState(false);
  const [pendingSideTileId, setPendingSideTileId] = useState<string | null>(null);
  const [copiedFlag, setCopiedFlag] = useState(false);

  const savedRoomSnapshotRef = useRef<string>('');
  const revealSubmittedKeyRef = useRef<string>('');
  const lastSoundKeyRef = useRef<string>('');

  useEffect(() => {
    if (user?.displayName) {
      setPlayerName((prev) =>
        prev === 'Player' || !prev.trim() ? user.displayName!.split(' ')[0] : prev
      );
    }
  }, [user?.displayName]);

  useEffect(() => {
    if (initialRoomCode) {
      setJoinCodeInput(normalizeRoomCode(initialRoomCode));
    }
  }, [initialRoomCode]);

  // Subscribe to user's existing open rooms for quick rejoin
  useEffect(() => {
    if (!user?.uid) {
      setMyRooms([]);
      return;
    }
    return subscribeMyActiveOnlineRooms(user.uid, setMyRooms);
  }, [user?.uid]);

  // Subscribe to active room & strictly private hand (own UID only)
  useEffect(() => {
    if (!activeRoomId || !user?.uid) {
      setRoom(null);
      setMyHand(null);
      return;
    }

    const unsubRoom = subscribeOnlineRoom(
      activeRoomId,
      (nextRoom) => {
        if (!nextRoom) {
          setRoom(null);
          setActiveRoomId(null);
          onNotify(bn ? 'রুমটি বন্ধ হয়ে গেছে।' : 'Room was closed by host.');
          return;
        }
        setRoom(nextRoom);
      },
      () => {
        setErrorMsg(
          bn
            ? 'রুম ডেটা লোড করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
            : 'Unable to sync room state. Please check your connection.'
        );
      }
    );

    const unsubHand = subscribeMyPrivateHand(activeRoomId, user.uid, setMyHand);

    return () => {
      unsubRoom();
      unsubHand();
    };
  }, [activeRoomId, bn, onNotify, user?.uid]);

  // WebRTC Live Voice Chat inside active room
  const voice = useRoomVoiceChat(
    room?.roomId || null,
    user?.uid || null,
    room?.participantUids || []
  );

  // Auto-submit private leftover hand when unsettled round enters 'round_end' (MIT / Block)
  useEffect(() => {
    if (!room || !user?.uid || !myHand) return;
    if (room.status !== 'round_end' || !room.pendingOutcome || room.pendingOutcome.settled) {
      return;
    }
    const mySeat = room.seats.find((s) => s.uid === user.uid);
    if (!mySeat) return;
    const slotKey = String(mySeat.slotIndex);
    if (room.revealedHands && Array.isArray(room.revealedHands[slotKey])) {
      return;
    }
    const submitKey = `${room.roomId}_r${room.roundNumber}_${myHand.roundNumber}`;
    if (myHand.roundNumber !== room.roundNumber || revealSubmittedKeyRef.current === submitKey) {
      return;
    }
    revealSubmittedKeyRef.current = submitKey;
    void submitHandRevealAndSettle(room.roomId, user.uid, myHand.tiles).catch(() => {
      revealSubmittedKeyRef.current = '';
    });
  }, [myHand, room, user?.uid]);

  // Sound & Auto-save settled rounds / completed match into local + cloud Match History
  useEffect(() => {
    if (!room || !user?.uid) return;
    const soundKey = `${room.roomId}_r${room.roundNumber}_${room.status}_${room.lastEvent}`;
    if (lastSoundKeyRef.current !== soundKey) {
      lastSoundKeyRef.current = soundKey;
      if (room.status === 'completed') {
        onVictorySound?.();
      } else if (room.status === 'round_end' && room.pendingOutcome?.settled) {
        onRoundEndSound?.();
      }
    }

    const canPersistHistory =
      room.roundHistory.length > 0 &&
      (room.status === 'completed' || (room.status === 'round_end' && room.pendingOutcome?.settled));
    if (canPersistHistory) {
      const saveSig = `${room.roomId}_h${room.roundHistory.length}_${room.status}`;
      if (savedRoomSnapshotRef.current !== saveSig) {
        savedRoomSnapshotRef.current = saveSig;
        const matchRecord = convertOnlineRoomToMatchRecord(room, user.uid);
        onSaveCompletedOnlineMatch(matchRecord);
      }
    }
  }, [onRoundEndSound, onSaveCompletedOnlineMatch, onVictorySound, room, user?.uid]);

  const mySeat = useMemo(() => {
    if (!room || !user?.uid) return null;
    return room.seats.find((s) => s.uid === user.uid) || null;
  }, [room, user?.uid]);

  const isHost = Boolean(room && user?.uid && room.hostUid === user.uid);
  const isDealer = Boolean(
    room && user?.uid && (room.dealerUid ? room.dealerUid === user.uid : room.hostUid === user.uid)
  );
  const currentDealerSlot = room ? (room.dealerSlot ?? 0) : 0;
  const currentDealerSeat = room ? room.seats[currentDealerSlot] : undefined;

  const isMyTurn = Boolean(
    room && mySeat && room.status === 'playing' && room.turnSlot === mySeat.slotIndex
  );

  const isOpeningMove = Boolean(
    room && (room.boardTiles.length === 0 || room.leftEnd === null || room.rightEnd === null)
  );

  const handTiles = useMemo(() => {
    if (!myHand || !room || myHand.roundNumber !== room.roundNumber) return [];
    return myHand.tiles || [];
  }, [myHand, room]);

  const playableSet = useMemo(() => {
    if (!room || !isMyTurn) return new Set<string>();
    return new Set(getPlayableTileIds(handTiles, room.leftEnd, room.rightEnd, isOpeningMove));
  }, [handTiles, isMyTurn, isOpeningMove, room]);

  const handPoints = useMemo(() => calculateTilesPoints(handTiles), [handTiles]);

  // Rule 5: Automatic Four-Doubles Detection immediately post-deal, before any first move
  const needsMyFourDoublesDecision = Boolean(
    room &&
      myHand &&
      room.status === 'checking_doubles' &&
      myHand.roundNumber === room.roundNumber &&
      myHand.hasFourDoubles &&
      myHand.fourDoublesDecision === 'pending'
  );

  useEffect(() => {
    if (!isMyTurn || room?.status !== 'playing') {
      setPassWarningOpen(false);
    }
  }, [isMyTurn, room?.status]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusyAction('create');
    setErrorMsg(null);
    try {
      const code = await createOnlineRoom(
        user,
        playerName,
        roomTitle || `${playerName.trim() || 'Friends'} Table`,
        holdRule,
        100
      );
      setActiveRoomId(code);
      onNotify(
        bn ? `রুম তৈরি হয়েছে: ${code}` : `Online room created: ${code}`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create room.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleanCode = normalizeRoomCode(joinCodeInput);
    if (!cleanCode) {
      setErrorMsg(bn ? 'রুম কোড লিখুন।' : 'Enter a valid room code.');
      return;
    }
    setBusyAction('join');
    setErrorMsg(null);
    try {
      const joinedId = await joinOnlineRoom(user, cleanCode, playerName);
      setActiveRoomId(joinedId);
      onNotify(
        bn ? `রুমে যুক্ত হয়েছেন: ${joinedId}` : `Joined room: ${joinedId}`
      );
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'ROOM_NOT_FOUND') {
        setErrorMsg(
          bn ? 'এই রুম কোডটি খুঁজে পাওয়া যায়নি।' : 'Room code not found.'
        );
      } else if (code === 'ROOM_FULL') {
        setErrorMsg(
          bn ? 'এই রুমে ইতিমধ্যে ৪ জন খেলোয়াড় পূর্ণ।' : 'Room already has 4 players.'
        );
      } else if (code === 'ROOM_ALREADY_STARTED') {
        setErrorMsg(
          bn ? 'এই রুমের খেলা ইতিমধ্যে শুরু হয়ে গেছে।' : 'Match already started in this room.'
        );
      } else {
        setErrorMsg(bn ? 'রুমে যুক্ত হওয়া যায়নি।' : 'Could not join room.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyInvite = async (includeUrl: boolean) => {
    if (!room) return;
    const url = `${getShareableOrigin()}/?onlineRoom=${room.roomId}`;
    const text = includeUrl
      ? bn
        ? `DOMINOS PITTU অনলাইন রুম কোড: ${room.roomId}\nলিংক: ${url}`
        : `Join my DOMINOS PITTU Online Room (${room.roomId}):\n${url}`
      : room.roomId;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedFlag(true);
      setTimeout(() => setCopiedFlag(false), 1800);
      onNotify(
        includeUrl
          ? bn
            ? 'ইনভাইট লিংক কপি হয়েছে!'
            : 'Invite link copied!'
          : bn
          ? `রুম কোড কপি হয়েছে: ${room.roomId}`
          : `Room code copied: ${room.roomId}`
      );
    } catch {
      onNotify(room.roomId);
    }
  };

  const handleTileTap = async (tileId: string) => {
    if (!room || !user || !isMyTurn || room.status !== 'playing' || busyAction) return;
    if (!playableSet.has(tileId)) return;

    onTileTapSound?.();
    const sides = getPlayableSides(tileId, room.leftEnd, room.rightEnd, isOpeningMove);
    if (sides.length > 1 && !isOpeningMove) {
      setPendingSideTileId(tileId);
      return;
    }

    setPendingSideTileId(null);
    setBusyAction('play');
    setErrorMsg(null);
    try {
      await playTileInRoom(room.roomId, user.uid, tileId, sides[0] || 'left');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'FIRST_MOVE_MUST_BE_0_0') {
        setErrorMsg(
          bn
            ? 'প্রথম চাল অবশ্যই ০|০ গুটি দিয়েই দিতে হবে।'
            : 'The opening move must be the 0|0 tile.'
        );
      } else {
        setErrorMsg(msg || 'Move failed.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmSide = async (side: 'left' | 'right') => {
    if (!room || !user || !pendingSideTileId || busyAction) return;
    const tileId = pendingSideTileId;
    setPendingSideTileId(null);
    setBusyAction('play');
    try {
      await playTileInRoom(room.roomId, user.uid, tileId, side);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Move failed.');
    } finally {
      setBusyAction(null);
    }
  };

  // Rule 4: Show strict সতর্কবার্তা alert when holding any matching tile, plus backend enforcement
  const handlePassTurn = async () => {
    if (!room || !user || !isMyTurn || room.status !== 'playing' || busyAction) return;
    if (playableSet.size > 0) {
      setPassWarningOpen(true);
      return;
    }

    setBusyAction('pass');
    setPendingSideTileId(null);
    setErrorMsg(null);
    try {
      await passTurnInRoom(room.roomId, user.uid);
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (
        code === 'PASS_REJECTED_MATCHING_TILE' ||
        code === 'PASS_REJECTED_FIRST_MOVE_REQUIRED'
      ) {
        setPassWarningOpen(true);
      } else {
        setErrorMsg(code || 'Pass failed.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleDealRound = async () => {
    if (!room || !user || !isDealer || busyAction) return;
    setBusyAction('deal');
    setErrorMsg(null);
    try {
      await dealRoundInRoom(room, user.uid);
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'NOT_AUTHORIZED_DEALER') {
        setErrorMsg(
          bn
            ? 'শুধুমাত্র অনুমোদিত ডিলার পরবর্তী রাউন্ডের গুটি বণ্টন করতে পারবেন।'
            : 'Only the authorized dealer can deal the next round.'
        );
      } else {
        setErrorMsg(code || 'Deal failed.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleFourDoublesDecision = async (decision: 'void' | 'ignore') => {
    if (!room || !user || !needsMyFourDoublesDecision || busyAction) return;
    setBusyAction(`4d_${decision}`);
    setErrorMsg(null);
    try {
      await respondToFourDoublesInRoom(room.roomId, user.uid, decision);
      onNotify(
        decision === 'void'
          ? bn
            ? 'রাউন্ড VOID করা হয়েছে। নতুন করে গুটি বণ্টন হবে।'
            : 'Round VOIDed. A fresh deal is ready.'
          : bn
          ? 'আপনি IGNORE বেছে নিয়েছেন — বর্তমান গুটি নিয়েই খেলা চলবে।'
          : 'Four-Doubles ignored — playing with current hand.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Decision failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleExitRoom = async () => {
    if (!room || !user) {
      setActiveRoomId(null);
      return;
    }
    voice.leaveVoice();
    if (room.status === 'waiting') {
      await leaveOrCloseOnlineRoom(room, user.uid).catch(() => {});
    }
    setActiveRoomId(null);
    setRoom(null);
    setMyHand(null);
    setPendingSideTileId(null);
    setPassWarningOpen(false);
    if (window.location.search.includes('onlineRoom=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  // --- Auth Guard ---
  if (!user) {
    return (
      <section className="rounded-2xl glass-panel border border-sky-200/85 dark:border-slate-800 shadow-sm p-3.5 text-center space-y-2.5">
        <div className="w-10 h-10 mx-auto rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center shadow-sm">
          <Users className="w-5 h-5" />
        </div>
        <div className="space-y-0.5">
          <h2 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
            {bn ? '৪ বন্ধুর অনলাইন টেবিল (রুম + ভয়েস চ্যাট)' : '4-Friend Online Table & Voice'}
          </h2>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug max-w-sm mx-auto">
            {bn
              ? 'চারটি আলাদা ফোন থেকে রুম তৈরি করে ডোমিনো খেলতে ও লাইভ কথা বলতে Google দিয়ে সাইন ইন করুন।'
              : 'Sign in with Google to create or join an online 4-player room with live voice chat.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onRequestGoogleSignIn()}
          className="h-8 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:opacity-95 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm"
        >
          <LogIn className="w-3.5 h-3.5" />
          <span>{bn ? 'Google দিয়ে সাইন ইন করুন' : 'Sign In with Google'}</span>
        </button>
      </section>
    );
  }

  // --- Lobby View (No Active Room) ---
  if (!room) {
    return (
      <div className="space-y-2 min-w-0">
        <section className="rounded-2xl glass-panel border border-sky-200/80 dark:border-slate-800 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold text-slate-800 dark:text-slate-100">
              {bn ? 'আপনার নাম (টেবিলে দেখাবে)' : 'Your Display Name'}
            </span>
            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
              1v1v1v1 · 100p
            </span>
          </div>
          <input
            type="text"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            maxLength={24}
            placeholder={bn ? 'আপনার নাম লিখুন' : 'Your Name'}
            className="w-full h-8 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-slate-950 px-2.5 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-indigo-500"
          />
        </section>

        {errorMsg && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 px-3 py-1.5 text-[11px] font-bold text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <form
            onSubmit={handleCreateRoom}
            className="rounded-2xl glass-panel border border-indigo-200/85 dark:border-indigo-900/70 p-2.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-black text-indigo-800 dark:text-indigo-200 flex items-center gap-1">
                <Plus className="w-3.5 h-3.5" />
                {bn ? 'নতুন রুম তৈরি' : 'Create Room'}
              </span>
              <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-900 rounded-lg p-0.5">
                {([5, 7, 10] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHoldRule(h)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                      holdRule === h
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    H≤{h}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="text"
              value={roomTitle}
              onChange={(e) => setRoomTitle(e.target.value)}
              maxLength={40}
              placeholder={bn ? 'টেবিলের নাম (ঐচ্ছিক)' : 'Room Title (Optional)'}
              className="w-full h-7 rounded-lg border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-slate-950 px-2 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={busyAction !== null}
              className="w-full h-8 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:opacity-95 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-xs disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {busyAction === 'create'
                  ? bn
                    ? 'তৈরি হচ্ছে...'
                    : 'Creating...'
                  : bn
                  ? 'অনলাইন রুম খুলুন'
                  : 'Create 4P Room'}
              </span>
            </button>
          </form>

          <form
            onSubmit={handleJoinRoom}
            className="rounded-2xl glass-panel border border-emerald-200/85 dark:border-emerald-900/70 p-2.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-black text-emerald-800 dark:text-emerald-200 flex items-center gap-1">
                <Link2 className="w-3.5 h-3.5" />
                {bn ? 'কোড দিয়ে যোগ দিন' : 'Join by Code'}
              </span>
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                e.g. DP7K3M
              </span>
            </div>
            <input
              type="text"
              value={joinCodeInput}
              onChange={(e) => {
                setJoinCodeInput(normalizeRoomCode(e.target.value));
                if (errorMsg) setErrorMsg(null);
              }}
              maxLength={12}
              placeholder={bn ? 'রুম কোড লিখুন' : 'Enter Room Code'}
              className="w-full h-7 rounded-lg border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-slate-950 px-2 text-xs font-black tracking-widest uppercase text-slate-900 dark:text-white outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={busyAction !== null || !joinCodeInput.trim()}
              className="w-full h-8 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-95 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-xs disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>
                {busyAction === 'join'
                  ? bn
                    ? 'যোগ হচ্ছে...'
                    : 'Joining...'
                  : bn
                  ? 'টেবিলে যোগ দিন'
                  : 'Join Online Table'}
              </span>
            </button>
          </form>
        </div>

        {myRooms.length > 0 && (
          <section className="rounded-2xl glass-panel border border-sky-200/80 dark:border-slate-800 p-2.5 space-y-1.5">
            <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              {bn ? 'আপনার চলমান রুম' : 'Your Active Rooms'}
            </div>
            <div className="space-y-1">
              {myRooms.map((r) => (
                <div
                  key={r.roomId}
                  className="rounded-xl border border-sky-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-950/75 px-2.5 py-1.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                      {r.roomId} · {r.roomTitle}
                    </div>
                    <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      {r.seats.length}/4 {bn ? 'খেলোয়াড়' : 'players'} · R{r.roundNumber}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveRoomId(r.roomId)}
                    className="h-7 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold shrink-0"
                  >
                    {bn ? 'খুলুন' : 'Rejoin'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  // --- Shared Compact Voice Bar ---
  const voiceBar = (
    <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl bg-slate-900/95 text-white px-2 py-1.5 border border-slate-700/80">
      <div className="flex items-center gap-1.5 min-w-0">
        {!voice.voiceJoined ? (
          <button
            type="button"
            onClick={() => void voice.joinVoice()}
            className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>{bn ? 'ভয়েস চালু' : 'Join Voice'}</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={voice.toggleSelfMute}
              disabled={!voice.micActive}
              className={`h-7 px-2 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 ${
                voice.isSelfMuted || !voice.micActive
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              } disabled:opacity-60`}
              title={bn ? 'নিজের মাইক মিউট/আনমিউট' : 'Mute/Unmute My Mic'}
            >
              {voice.isSelfMuted || !voice.micActive ? (
                <MicOff className="w-3.5 h-3.5" />
              ) : (
                <Mic className="w-3.5 h-3.5" />
              )}
              <span>
                {!voice.micActive
                  ? bn
                    ? 'শুনুন'
                    : 'Listen'
                  : voice.isSelfMuted
                  ? bn
                    ? 'মাইক মিউট'
                    : 'Muted'
                  : bn
                  ? 'কথা বলুন'
                  : 'Mic On'}
              </span>
            </button>

            <button
              type="button"
              onClick={voice.toggleMuteAllPeers}
              className={`h-7 px-2 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 shrink-0 ${
                voice.allPeersMuted
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-700 hover:bg-slate-600 text-slate-100'
              }`}
              title={bn ? 'সব বন্ধুর আওয়াজ মিউট করুন' : 'Mute All Friends'}
            >
              {voice.allPeersMuted ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
              <span>{voice.allPeersMuted ? (bn ? 'আনমিউট' : 'Unmute All') : bn ? 'সব মিউট' : 'Mute All'}</span>
            </button>
          </>
        )}
      </div>

      <div className="flex items-center gap-1 text-[10px] font-bold text-slate-300">
        {voice.voiceJoined && (
          <button
            type="button"
            onClick={voice.leaveVoice}
            className="h-6 px-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold"
          >
            {bn ? 'ভয়েস বন্ধ' : 'Leave Mic'}
          </button>
        )}
        {voice.voiceError && (
          <span className="text-amber-300 truncate max-w-[160px]">{voice.voiceError}</span>
        )}
      </div>
    </div>
  );

  // --- Waiting Room View (Round 1 ONLY P1 Host deals) ---
  if (room.status === 'waiting') {
    const seatsFilled = room.seats.length;
    return (
      <div className="space-y-2 min-w-0">
        <section className="rounded-2xl glass-panel border border-indigo-200/85 dark:border-slate-800 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-xs font-black tracking-widest">
                  {room.roomId}
                </span>
                <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                  {room.roomTitle}
                </span>
              </div>
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                {seatsFilled}/4 {bn ? 'বন্ধু যুক্ত' : 'Friends Joined'} · Hold ≤{room.holdThreshold} · Target {room.targetPoints}p
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleExitRoom()}
              className="h-7 px-2 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
            >
              <DoorOpen className="w-3.5 h-3.5" />
              <span>{isHost ? (bn ? 'রুম বন্ধ' : 'Close') : bn ? 'বের হন' : 'Leave'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopyInvite(false)}
              className="h-7 rounded-lg border border-sky-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-[11px] font-bold inline-flex items-center justify-center gap-1"
            >
              {copiedFlag ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{bn ? 'কোড কপি' : 'Copy Code'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyInvite(true)}
              className="h-7 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{bn ? 'লিংক শেয়ার' : 'Copy Invite Link'}</span>
            </button>
          </div>

          {voiceBar}
        </section>

        <div className="grid grid-cols-2 gap-1.5">
          {([0, 1, 2, 3] as const).map((idx) => {
            const seat = room.seats[idx];
            const isSpeaking = seat ? Boolean(voice.speakingUids[seat.uid]) : false;
            const isMe = seat?.uid === user.uid;
            const isPeerMuted = seat && !isMe ? Boolean(voice.mutedPeers[seat.uid]) : false;

            return (
              <div
                key={idx}
                className={`rounded-xl border p-2 transition-all ${
                  seat
                    ? isSpeaking
                      ? 'border-emerald-500 ring-2 ring-emerald-400/50 bg-emerald-50/90 dark:bg-emerald-950/35'
                      : 'border-sky-200/90 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90'
                    : 'border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/40'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="px-1.5 py-0.2 rounded bg-slate-800 text-white text-[9px] font-black">
                    P{idx + 1}
                  </span>
                  {seat ? (
                    <div className="flex items-center gap-1">
                      {idx === 0 && (
                        <span title={bn ? 'রাউন্ড ১ ডিলার' : 'Round 1 Host Dealer'}>
                          <Crown className="w-3 h-3 text-amber-500" />
                        </span>
                      )}
                      {!isMe && voice.voiceJoined && (
                        <button
                          type="button"
                          onClick={() => voice.toggleMutePeer(seat.uid)}
                          className={`p-1 rounded ${
                            isPeerMuted
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                          }`}
                          title={isPeerMuted ? 'Unmute' : 'Mute'}
                        >
                          {isPeerMuted ? (
                            <VolumeX className="w-3 h-3" />
                          ) : (
                            <Volume2 className="w-3 h-3" />
                          )}
                        </button>
                      )}
                    </div>
                  ) : (
                    <span className="text-[9.5px] font-semibold text-slate-400">
                      {bn ? 'খালি' : 'Open'}
                    </span>
                  )}
                </div>
                <div className="mt-1 text-xs font-black text-slate-900 dark:text-white truncate">
                  {seat ? `${seat.name}${isMe ? (bn ? ' (আপনি)' : ' (You)') : ''}` : bn ? 'অপেক্ষারত...' : 'Waiting...'}
                </div>
                <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  {seat ? (seat.isReady ? (bn ? 'প্রস্তুত' : 'Ready') : bn ? 'অপেক্ষায়' : 'Not Ready') : '—'}
                </div>
              </div>
            );
          })}
        </div>

        {/* Round 1 Deal strictly restricted to Host (P1) — no manual host transfer */}
        {isDealer ? (
          <button
            type="button"
            disabled={seatsFilled < 4 || busyAction !== null}
            onClick={() => void handleDealRound()}
            className="w-full h-9 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-95 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>
              {seatsFilled < 4
                ? bn
                  ? `আরও ${4 - seatsFilled} জন বন্ধুর জন্য অপেক্ষা (${seatsFilled}/4)`
                  : `Waiting for ${4 - seatsFilled} more friend(s) (${seatsFilled}/4)`
                : busyAction === 'deal'
                ? bn
                  ? 'ঘুটি বণ্টন হচ্ছে...'
                  : 'Dealing Tiles...'
                : bn
                ? '২৮ গুটি বণ্টন করে রাউন্ড ১ শুরু করুন'
                : 'Deal 28 Tiles & Start Round 1'}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void toggleReadyInRoom(room.roomId, user.uid)}
            className="w-full h-8 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center justify-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            <span>
              {mySeat?.isReady
                ? bn
                  ? `প্রস্তুত (${currentDealerSeat?.name || 'P1'} রাউন্ড ১ বণ্টন করবে)`
                  : `Ready — Waiting for ${currentDealerSeat?.name || 'P1'} to deal`
                : bn
                ? 'প্রস্তুত হন'
                : 'Mark Ready'}
            </span>
          </button>
        )}
      </div>
    );
  }

  // --- Active Tabletop View (checking_doubles / playing / round_end / completed) ---
  const currentTurnSeat = room.seats[room.turnSlot];
  const pendingTileObj = pendingSideTileId ? getTileById(pendingSideTileId) : null;
  const showTurnAndStarter =
    room.status === 'playing' || room.status === 'round_end' || room.status === 'completed';

  return (
    <div className="space-y-2 min-w-0">
      {/* Slim Top Status + Voice Bar */}
      <section className="rounded-2xl glass-panel border border-sky-200/80 dark:border-slate-800 p-2 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-black tracking-wider">
              {room.roomId}
            </span>
            <span className="text-[11px] font-black text-slate-900 dark:text-white truncate">
              R{room.roundNumber} · {room.targetPoints}p · H≤{room.holdThreshold}
            </span>
            {room.isTieBreakerActive && (
              <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[9.5px] font-black">
                TB
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => void handleExitRoom()}
            className="h-6 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-[10.5px] font-bold inline-flex items-center gap-1 shrink-0"
          >
            <DoorOpen className="w-3 h-3" />
            <span>{bn ? 'বের হন' : 'Exit'}</span>
          </button>
        </div>

        {voiceBar}
      </section>

      {/* 4 Compact Seats Strip (Zero secret opponent tile information exposed) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {room.seats.map((seat) => {
          const isTurn = room.status === 'playing' && room.turnSlot === seat.slotIndex;
          const isMe = seat.uid === user.uid;
          const isSpeaking = Boolean(voice.speakingUids[seat.uid]);
          const isPeerMuted = !isMe && Boolean(voice.mutedPeers[seat.uid]);
          const isStarter = showTurnAndStarter && room.starterSlot === seat.slotIndex;
          const isSeatDealer = currentDealerSlot === seat.slotIndex;

          return (
            <div
              key={seat.uid}
              className={`rounded-xl border p-1.5 transition-all ${
                isTurn
                  ? 'border-amber-400 bg-amber-50/95 dark:bg-amber-950/45 shadow-sm'
                  : isSpeaking
                  ? 'border-emerald-500 ring-1 ring-emerald-400 bg-emerald-50/85 dark:bg-emerald-950/35'
                  : 'border-sky-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1 min-w-0">
                  <span
                    className={`px-1 py-0.2 rounded text-[8.5px] font-black ${
                      isTurn ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-white'
                    }`}
                  >
                    P{seat.slotIndex + 1}
                  </span>
                  <span className="text-[11px] font-black text-slate-900 dark:text-white truncate">
                    {seat.name}
                  </span>
                  {isSeatDealer && (
                    <span
                      className="px-1 rounded bg-indigo-600 text-white text-[8px] font-black"
                      title={bn ? 'বর্তমান ডিলার' : 'Current Dealer'}
                    >
                      D
                    </span>
                  )}
                  {isStarter && (
                    <span
                      className="text-[9px] font-black text-amber-600 dark:text-amber-300"
                      title={bn ? '০|০ প্রথম চাল' : '0|0 First Starter'}
                    >
                      ★
                    </span>
                  )}
                </div>

                {!isMe && (
                  <button
                    type="button"
                    onClick={() => voice.toggleMutePeer(seat.uid)}
                    className={`p-1 rounded shrink-0 ${
                      isPeerMuted
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                    title={isPeerMuted ? 'Unmute Player' : 'Mute Player'}
                  >
                    {isPeerMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                  </button>
                )}
              </div>

              <div className="mt-1 flex items-center justify-between gap-1 text-[10.5px] tabular-score">
                <span className="font-black text-slate-900 dark:text-white">
                  {seat.totalPoints}p
                </span>
                <span className="font-bold text-slate-600 dark:text-slate-300">
                  {seat.tileCount}T
                </span>
              </div>

              <div className="flex items-center justify-between gap-1 text-[9px] font-bold text-slate-500 dark:text-slate-400 truncate mt-0.5">
                <span className="truncate">{seat.lastAction || '—'}</span>
                {(seat.mitCount > 0 || seat.holdCount > 0) && (
                  <span className="text-emerald-700 dark:text-emerald-300 shrink-0">
                    {seat.mitCount > 0 ? `M${seat.mitCount}` : ''}
                    {seat.holdCount > 0 ? ` H${seat.holdCount}` : ''}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Center Felt Domino Tabletop */}
      <section className="rounded-2xl bg-gradient-to-br from-[#0F5132] via-[#0B3D26] to-[#07291A] border border-emerald-700/70 shadow-md p-2.5 space-y-2 text-white">
        <div className="flex items-center justify-between gap-2 text-[10.5px]">
          <span className="font-bold text-emerald-100 truncate">{room.lastEventText}</span>
          {room.leftEnd !== null && room.rightEnd !== null && (
            <div className="flex items-center gap-1 shrink-0 tabular-score">
              <span className="px-1.5 py-0.5 rounded bg-black/35 border border-emerald-400/40 font-black text-amber-300">
                L:{room.leftEnd}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-black/35 border border-emerald-400/40 font-black text-amber-300">
                R:{room.rightEnd}
              </span>
            </div>
          )}
        </div>

        <div className="min-h-[68px] rounded-xl bg-black/25 border border-emerald-500/25 p-2 flex flex-wrap items-center justify-center gap-1">
          {room.status === 'checking_doubles' ? (
            <span className="text-[11px] font-bold text-amber-200 text-center">
              {bn
                ? '৭টি করে গুটি বণ্টন হয়েছে · প্রথম চালের আগে Double পরীক্ষা চলছে...'
                : 'All 7 tiles dealt · Validating hands before first move...'}
            </span>
          ) : room.boardTiles.length === 0 ? (
            <span className="text-[11px] font-semibold text-emerald-200/90 text-center">
              {isMyTurn
                ? bn
                  ? 'বাধ্যতামূলক প্রথম চাল: আপনার হাতে থাকা ০|০ গুটি দিয়ে খেলা শুরু করুন'
                  : 'Mandatory first move: Play 0|0 to start the round'
                : bn
                ? `${currentTurnSeat?.name || ''} ০|০ গুটি দিয়ে প্রথম চাল দেবেন...`
                : `Waiting for ${currentTurnSeat?.name || ''} to open with 0|0...`}
            </span>
          ) : (
            room.boardTiles.map((piece, idx) => (
              <MiniBoardDomino
                key={`${piece.tileId}-${idx}`}
                piece={piece}
                isLatest={idx === 0 || idx === room.boardTiles.length - 1}
              />
            ))
          )}
        </div>
      </section>

      {errorMsg && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 px-3 py-1.5 text-[11px] font-bold text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Round End / Completed Summary Panel */}
      {(room.status === 'round_end' || room.status === 'completed') && (
        <section className="rounded-2xl glass-panel border border-amber-300 dark:border-amber-700/70 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-slate-900 dark:text-white">
              {room.status === 'completed'
                ? bn
                  ? `ম্যাচ সম্পন্ন · বিজয়ী: ${(room.winnerNames || []).join(' & ')}`
                  : `Match Complete · Winners: ${(room.winnerNames || []).join(' & ')}`
                : bn
                ? `রাউন্ড ${room.roundNumber} ফলাফল`
                : `Round ${room.roundNumber} Summary`}
            </span>
            {room.status === 'round_end' && !room.pendingOutcome?.settled && (
              <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300">
                {bn ? 'গুটি হিসেব হচ্ছে...' : 'Settling hands...'}
              </span>
            )}
          </div>

          {room.pendingOutcome?.settled && room.roundHistory.length > 0 && (
            <>
              <div className="grid grid-cols-2 gap-1.5">
                {(() => {
                  const latest = room.roundHistory[room.roundHistory.length - 1];
                  const isFourDoublesVoid = latest.roundEvent === 'four_doubles';
                  return room.seats.map((seat, idx) => {
                    const leftover = latest.leftoverTilesPerSlot[idx] || [];
                    const pts = latest.pointsPerSlot[idx] ?? 0;
                    return (
                      <div
                        key={seat.uid}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 px-2 py-1.5"
                      >
                        <div className="flex items-center justify-between gap-1 text-[11px] font-black">
                          <span className="truncate text-slate-900 dark:text-white">{seat.name}</span>
                          <span className="text-indigo-700 dark:text-indigo-300">+{pts}p</span>
                        </div>
                        <div className="text-[9.5px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                          {isFourDoublesVoid
                            ? 'VOID (0p)'
                            : leftover.length === 0
                            ? '0T (MIT)'
                            : leftover.map(formatTileLabel).join(' ')}
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>

              {(() => {
                const latest = room.roundHistory[room.roundHistory.length - 1];
                if (!latest.fourDoublesIgnoredNames || latest.fourDoublesIgnoredNames.length === 0) {
                  return null;
                }
                return (
                  <div className="rounded-lg bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 px-2 py-1 text-[10px] font-bold text-purple-800 dark:text-purple-200">
                    {bn
                      ? `৪-ডাবলস IGNORE সংরক্ষিত: ${latest.fourDoublesIgnoredNames.join(', ')}`
                      : `4-Doubles IGNORE logged: ${latest.fourDoublesIgnoredNames.join(', ')}`}
                  </div>
                );
              })()}
            </>
          )}

          {/* Rule 1: ONLY current authorized Dealer (MIT / HOLD winner, or retained dealer after VOID) can deal */}
          {room.status === 'round_end' && room.pendingOutcome?.settled && (
            isDealer ? (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleDealRound()}
                className="w-full h-8 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-xs disabled:opacity-60"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>
                  {busyAction === 'deal'
                    ? bn
                      ? 'গুটি বণ্টন হচ্ছে...'
                      : 'Dealing...'
                    : bn
                    ? `রাউন্ড ${room.roundNumber + 1}-এর গুটি বণ্টন করুন`
                    : `Deal Round ${room.roundNumber + 1}`}
                </span>
              </button>
            ) : (
              <div className="text-center text-[11px] font-bold text-slate-700 dark:text-slate-200 py-1">
                {bn
                  ? `পরবর্তী গুটি বণ্টন করবেন: ${currentDealerSeat?.name || 'Dealer'} (P${currentDealerSlot + 1})`
                  : `Waiting for ${currentDealerSeat?.name || 'Dealer'} (P${currentDealerSlot + 1}) to deal Round ${room.roundNumber + 1}...`}
              </div>
            )
          )}

          {room.status === 'completed' && (
            <div className="flex items-center gap-2">
              <div className="flex-1 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300">
                {bn ? 'হিস্ট্রি ও স্ট্যান্ডিংসে সংরক্ষিত হয়েছে।' : 'Saved to Match History & Standings.'}
              </div>
              <button
                type="button"
                onClick={() => void handleExitRoom()}
                className="h-8 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black"
              >
                {bn ? 'লবিতে ফিরুন' : 'Back to Lobby'}
              </button>
            </div>
          )}
        </section>
      )}

      {/* Side Choice Prompt when a Domino fits BOTH Left and Right ends */}
      {pendingTileObj && room.status === 'playing' && (
        <div className="rounded-xl border border-amber-400 bg-amber-50 dark:bg-amber-950/70 p-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-black text-slate-900 dark:text-white">
            {bn
              ? `${pendingTileObj.a}|${pendingTileObj.b} কোন পাশে বসাবেন?`
              : `Place ${pendingTileObj.a}|${pendingTileObj.b} on which end?`}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleConfirmSide('left')}
              className="h-7 px-2.5 rounded-lg bg-blue-600 text-white text-[11px] font-black"
            >
              {bn ? `বামে (L:${room.leftEnd})` : `Left (L:${room.leftEnd})`}
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmSide('right')}
              className="h-7 px-2.5 rounded-lg bg-emerald-600 text-white text-[11px] font-black"
            >
              {bn ? `ডানে (R:${room.rightEnd})` : `Right (R:${room.rightEnd})`}
            </button>
            <button
              type="button"
              onClick={() => setPendingSideTileId(null)}
              className="h-7 px-2 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Bottom Private Hand Rack (Shown during checking_doubles & playing — strictly own 7 tiles only) */}
      {(room.status === 'checking_doubles' || room.status === 'playing') && (
        <section
          className={`rounded-2xl glass-panel border p-2.5 space-y-2 ${
            isMyTurn
              ? 'border-amber-400 ring-1 ring-amber-400/50'
              : 'border-sky-200/80 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                  room.status === 'checking_doubles'
                    ? 'bg-purple-600 text-white'
                    : isMyTurn
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {room.status === 'checking_doubles'
                  ? bn
                    ? 'গুটি যাচাই চলছে'
                    : 'Hand Check'
                  : isMyTurn
                  ? bn
                    ? 'আপনার চাল'
                    : 'Your Turn'
                  : bn
                  ? `${currentTurnSeat?.name || ''}-এর চাল`
                  : `${currentTurnSeat?.name || ''}'s Turn`}
              </span>
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 tabular-score truncate">
                {handTiles.length}T · {handPoints}p
              </span>
            </div>

            {/* Rule 4: Pass button stays clickable on player's turn to enforce matching-tile alert & backend check */}
            <div className="flex items-center gap-1.5 shrink-0">
              {isMyTurn && room.status === 'playing' && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handlePassTurn()}
                  className={`h-7 px-3 rounded-lg text-[11px] font-black shadow-xs transition-colors ${
                    playableSet.size === 0
                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                      : 'border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-200 hover:bg-rose-100'
                  }`}
                >
                  {bn ? 'পাস দিন' : 'Pass'}
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {handTiles.map((tileId) => {
              const tile = getTileById(tileId);
              if (!tile) return null;
              const canPlay = room.status === 'playing' && isMyTurn && playableSet.has(tileId);
              return (
                <DominoTileSvg
                  key={tileId}
                  tile={tile}
                  selected={pendingSideTileId === tileId}
                  disabled={!canPlay || busyAction !== null}
                  onClick={() => void handleTileTap(tileId)}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Rule 4 Modal: Pass Button Validation Alert (সতর্কবার্তা) */}
      {passWarningOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="pass-warning-title"
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border-2 border-amber-400 shadow-2xl p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 id="pass-warning-title" className="text-sm font-black text-slate-900 dark:text-white">
                {bn ? 'সতর্কবার্তা' : 'সতর্কবার্তা / Warning'}
              </h3>
            </div>
            <p className="text-xs sm:text-[13px] font-semibold text-slate-700 dark:text-slate-200 leading-relaxed">
              {bn
                ? 'আপনার হাতে Matching গুটি রয়েছে। Pass করা যাবে না। অনুগ্রহ করে Matching গুটি দিয়ে চাল দিন।'
                : 'আপনার হাতে Matching গুটি রয়েছে। Pass করা যাবে না। অনুগ্রহ করে Matching গুটি দিয়ে চাল দিন। (You have a matching tile in hand.)'}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPassWarningOpen(false)}
                className="h-8 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black"
              >
                {bn ? 'ঠিক আছে' : 'OK'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rule 5 Modal: Automatic Post-Deal Four-Doubles Alert (VOID / IGNORE) */}
      {needsMyFourDoublesDecision && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="four-doubles-title"
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border-2 border-purple-500 shadow-2xl p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-purple-600 dark:text-purple-400">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <h3 id="four-doubles-title" className="text-sm font-black text-slate-900 dark:text-white">
                Four-Doubles Alert
              </h3>
            </div>

            <p className="text-xs sm:text-[13px] font-semibold text-slate-700 dark:text-slate-200 leading-relaxed">
              {bn
                ? 'আপনার হাতে ৪টি বা তার বেশি Double গুটি রয়েছে। আপনি কি এই গুটি নিয়ে খেলতে চান, নাকি রাউন্ড VOID করবেন?'
                : 'আপনার হাতে ৪টি বা তার বেশি Double গুটি রয়েছে। আপনি কি এই গুটি নিয়ে খেলতে চান, নাকি রাউন্ড VOID করবেন? (You were dealt 4+ Double tiles. Play with this hand or VOID the deal?)'}
            </p>

            {/* Show ONLY this player's own 7 dealt tiles for careful inspection before deciding */}
            <div className="rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2 flex flex-wrap items-center justify-center gap-1 pointer-events-none">
              {handTiles.map((tileId) => {
                const tile = getTileById(tileId);
                if (!tile) return null;
                return (
                  <DominoTileSvg
                    key={`4d-${tileId}`}
                    tile={tile}
                  />
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleFourDoublesDecision('void')}
                className="h-9 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black tracking-wide shadow-sm disabled:opacity-60"
              >
                {busyAction === '4d_void' ? '...' : 'VOID'}
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleFourDoublesDecision('ignore')}
                className="h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black tracking-wide shadow-sm disabled:opacity-60"
              >
                {busyAction === '4d_ignore' ? '...' : 'IGNORE'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
