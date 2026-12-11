import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../services/firebase';
import { WebRtcSignalDoc } from '../types/domino';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export interface UseRoomVoiceChatReturn {
  voiceJoined: boolean;
  micActive: boolean;
  isSelfMuted: boolean;
  mutedPeers: Record<string, boolean>;
  allPeersMuted: boolean;
  peerStates: Record<string, 'connecting' | 'connected' | 'disconnected'>;
  speakingUids: Record<string, boolean>;
  voiceError: string | null;
  joinVoice: () => Promise<void>;
  leaveVoice: () => void;
  toggleSelfMute: () => void;
  toggleMutePeer: (peerUid: string) => void;
  toggleMuteAllPeers: () => void;
}

export function useRoomVoiceChat(
  roomId: string | null,
  myUid: string | null,
  participantUids: string[]
): UseRoomVoiceChatReturn {
  const [voiceJoined, setVoiceJoined] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [isSelfMuted, setIsSelfMuted] = useState(false);
  const [mutedPeers, setMutedPeers] = useState<Record<string, boolean>>({});
  const [peerStates, setPeerStates] = useState<
    Record<string, 'connecting' | 'connected' | 'disconnected'>
  >({});
  const [speakingUids, setSpeakingUids] = useState<Record<string, boolean>>({});
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const localStreamRef = useRef<MediaStream | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const makingOfferRef = useRef<Map<string, boolean>>(new Map());
  const remoteAudiosRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const remoteStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const processedSignalIdsRef = useRef<Set<string>>(new Set());
  const audioContextRef = useRef<AudioContext | null>(null);
  const analysersRef = useRef<Map<string, { analyser: AnalyserNode; data: Uint8Array<ArrayBuffer> }>>(new Map());
  const mutedPeersRef = useRef<Record<string, boolean>>({});
  mutedPeersRef.current = mutedPeers;

  const otherUids = participantUids.filter((id) => id && id !== myUid);

  const attachAudioMeter = useCallback((uid: string, stream: MediaStream) => {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!audioContextRef.current) {
        audioContextRef.current = new Ctx();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      analysersRef.current.set(uid, { analyser, data });
    } catch {
      // Audio meter optional
    }
  }, []);

  const sendSignal = useCallback(
    async (
      toUid: string,
      type: WebRtcSignalDoc['type'],
      signalData: Record<string, unknown>
    ) => {
      if (!roomId || !myUid) return;
      const signalId = `sig_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      const ref = doc(db, 'onlineRooms', roomId, 'signals', signalId);
      const payload: WebRtcSignalDoc = {
        signalId,
        roomId,
        fromUid: myUid,
        toUid,
        type,
        signalData,
        createdAt: serverTimestamp(),
      };
      try {
        await setDoc(ref, payload);
      } catch (err) {
        console.warn('Voice signal send skipped:', err);
      }
    },
    [myUid, roomId]
  );

  const cleanupPeer = useCallback((peerUid: string) => {
    const pc = pcsRef.current.get(peerUid);
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onnegotiationneeded = null;
      pc.onconnectionstatechange = null;
      pc.close();
      pcsRef.current.delete(peerUid);
    }
    const audio = remoteAudiosRef.current.get(peerUid);
    if (audio) {
      audio.pause();
      audio.srcObject = null;
      remoteAudiosRef.current.delete(peerUid);
    }
    remoteStreamsRef.current.delete(peerUid);
    analysersRef.current.delete(peerUid);
    makingOfferRef.current.delete(peerUid);
    setPeerStates((prev) => {
      const next = { ...prev };
      delete next[peerUid];
      return next;
    });
  }, []);

  const getOrCreatePeerConnection = useCallback(
    (peerUid: string): RTCPeerConnection => {
      const existing = pcsRef.current.get(peerUid);
      if (existing) return existing;

      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcsRef.current.set(peerUid, pc);
      setPeerStates((prev) => ({ ...prev, [peerUid]: 'connecting' }));

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getAudioTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      } else {
        // Allow receiving remote friends' voices even if mic isn't shared
        pc.addTransceiver('audio', { direction: 'recvonly' });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          const cand = event.candidate.toJSON();
          void sendSignal(peerUid, 'ice', {
            candidate: cand.candidate || '',
            sdpMid: cand.sdpMid ?? '',
            sdpMLineIndex: cand.sdpMLineIndex ?? 0,
          });
        }
      };

      pc.ontrack = (event) => {
        const stream = event.streams[0] || new MediaStream([event.track]);
        remoteStreamsRef.current.set(peerUid, stream);
        let audioEl = remoteAudiosRef.current.get(peerUid);
        if (!audioEl) {
          audioEl = new Audio();
          audioEl.autoplay = true;
          audioEl.setAttribute('playsinline', 'true');
          remoteAudiosRef.current.set(peerUid, audioEl);
        }
        audioEl.srcObject = stream;
        audioEl.muted = Boolean(mutedPeersRef.current[peerUid]);
        void audioEl.play().catch(() => {});
        attachAudioMeter(peerUid, stream);
      };

      pc.onnegotiationneeded = async () => {
        try {
          makingOfferRef.current.set(peerUid, true);
          await pc.setLocalDescription();
          if (pc.localDescription) {
            await sendSignal(peerUid, 'offer', {
              type: pc.localDescription.type,
              sdp: pc.localDescription.sdp || '',
            });
          }
        } catch {
          // Ignore transient negotiation race
        } finally {
          makingOfferRef.current.set(peerUid, false);
        }
      };

      pc.onconnectionstatechange = () => {
        const st = pc.connectionState;
        setPeerStates((prev) => ({
          ...prev,
          [peerUid]:
            st === 'connected'
              ? 'connected'
              : st === 'failed' || st === 'closed' || st === 'disconnected'
              ? 'disconnected'
              : 'connecting',
        }));
      };

      return pc;
    },
    [attachAudioMeter, sendSignal]
  );

  const leaveVoice = useCallback(() => {
    for (const peerUid of Array.from(pcsRef.current.keys())) {
      cleanupPeer(peerUid);
    }
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
    if (myUid) {
      analysersRef.current.delete(myUid);
    }
    processedSignalIdsRef.current.clear();
    setVoiceJoined(false);
    setMicActive(false);
    setIsSelfMuted(false);
    setSpeakingUids({});
    setVoiceError(null);
  }, [cleanupPeer, myUid]);

  const joinVoice = useCallback(async () => {
    if (!roomId || !myUid) return;
    setVoiceError(null);
    let hasMic = false;
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
        localStreamRef.current = stream;
        hasMic = true;
        attachAudioMeter(myUid, stream);
      } else {
        setVoiceError('Microphone not supported in this browser (listen-only mode).');
      }
    } catch {
      setVoiceError('Mic permission blocked — listen-only mode active.');
    }

    setMicActive(hasMic);
    setIsSelfMuted(!hasMic);
    setVoiceJoined(true);
  }, [attachAudioMeter, myUid, roomId]);

  // Connect to current room peers whenever voiceJoined + otherUids update
  useEffect(() => {
    if (!voiceJoined || !roomId || !myUid) return;

    const currentPeerSet = new Set(otherUids);
    for (const existingPeer of Array.from(pcsRef.current.keys())) {
      if (!currentPeerSet.has(existingPeer)) {
        cleanupPeer(existingPeer);
      }
    }

    for (const peerUid of otherUids) {
      if (!pcsRef.current.has(peerUid)) {
        const pc = getOrCreatePeerConnection(peerUid);
        // Lexicographically smaller UID initiates offer
        if (myUid < peerUid && pc.signalingState === 'stable') {
          void (async () => {
            try {
              makingOfferRef.current.set(peerUid, true);
              await pc.setLocalDescription();
              if (pc.localDescription) {
                await sendSignal(peerUid, 'offer', {
                  type: pc.localDescription.type,
                  sdp: pc.localDescription.sdp || '',
                });
              }
            } catch {
              // Ignore
            } finally {
              makingOfferRef.current.set(peerUid, false);
            }
          })();
        }
      }
    }
  }, [cleanupPeer, getOrCreatePeerConnection, myUid, otherUids, roomId, sendSignal, voiceJoined]);

  // Subscribe to incoming WebRTC signals addressed to myUid
  useEffect(() => {
    if (!voiceJoined || !roomId || !myUid) return;
    const signalsQ = query(
      collection(db, 'onlineRooms', roomId, 'signals'),
      where('toUid', '==', myUid),
      limit(50)
    );

    const unsub = onSnapshot(
      signalsQ,
      (snap) => {
        for (const docSnap of snap.docs) {
          const sig = docSnap.data() as WebRtcSignalDoc;
          if (!sig || processedSignalIdsRef.current.has(sig.signalId)) continue;
          processedSignalIdsRef.current.add(sig.signalId);

          void (async () => {
            const peerUid = sig.fromUid;
            const pc = getOrCreatePeerConnection(peerUid);
            const polite = myUid > peerUid;

            try {
              if (sig.type === 'offer') {
                const offerCollision =
                  makingOfferRef.current.get(peerUid) || pc.signalingState !== 'stable';
                if (!polite && offerCollision) {
                  return;
                }
                const sdpDesc: RTCSessionDescriptionInit = {
                  type: 'offer',
                  sdp: String(sig.signalData?.sdp || ''),
                };
                await pc.setRemoteDescription(sdpDesc);
                await pc.setLocalDescription();
                if (pc.localDescription) {
                  await sendSignal(peerUid, 'answer', {
                    type: pc.localDescription.type,
                    sdp: pc.localDescription.sdp || '',
                  });
                }
              } else if (sig.type === 'answer') {
                if (pc.signalingState === 'have-local-offer') {
                  await pc.setRemoteDescription({
                    type: 'answer',
                    sdp: String(sig.signalData?.sdp || ''),
                  });
                }
              } else if (sig.type === 'ice') {
                const candidate = String(sig.signalData?.candidate || '');
                if (candidate) {
                  await pc.addIceCandidate({
                    candidate,
                    sdpMid: String(sig.signalData?.sdpMid || ''),
                    sdpMLineIndex: Number(sig.signalData?.sdpMLineIndex || 0),
                  });
                }
              }
            } catch (err) {
              console.warn('WebRTC signal error:', err);
            } finally {
              void deleteDoc(doc(db, 'onlineRooms', roomId, 'signals', sig.signalId)).catch(
                () => {}
              );
            }
          })();
        }
      },
      () => {
        // Non-fatal listener cleanup
      }
    );

    return () => unsub();
  }, [getOrCreatePeerConnection, myUid, roomId, sendSignal, voiceJoined]);

  // Speaking level polling for active avatars
  useEffect(() => {
    if (!voiceJoined) return;
    const timer = window.setInterval(() => {
      const next: Record<string, boolean> = {};
      for (const [uid, entry] of analysersRef.current.entries()) {
        if (uid === myUid && isSelfMuted) {
          next[uid] = false;
          continue;
        }
        if (uid !== myUid && mutedPeersRef.current[uid]) {
          next[uid] = false;
          continue;
        }
        entry.analyser.getByteFrequencyData(entry.data);
        let peak = 0;
        for (let i = 0; i < entry.data.length; i++) {
          if (entry.data[i] > peak) peak = entry.data[i];
        }
        next[uid] = peak > 28;
      }
      setSpeakingUids(next);
    }, 180);
    return () => window.clearInterval(timer);
  }, [isSelfMuted, myUid, voiceJoined]);

  // Sync muted state on local tracks
  const toggleSelfMute = useCallback(() => {
    if (!localStreamRef.current) return;
    setIsSelfMuted((prev) => {
      const next = !prev;
      for (const track of localStreamRef.current?.getAudioTracks() || []) {
        track.enabled = !next;
      }
      return next;
    });
  }, []);

  const toggleMutePeer = useCallback((peerUid: string) => {
    setMutedPeers((prev) => {
      const nextVal = !prev[peerUid];
      const audioEl = remoteAudiosRef.current.get(peerUid);
      if (audioEl) {
        audioEl.muted = nextVal;
      }
      return { ...prev, [peerUid]: nextVal };
    });
  }, []);

  const allPeersMuted =
    otherUids.length > 0 && otherUids.every((uid) => Boolean(mutedPeers[uid]));

  const toggleMuteAllPeers = useCallback(() => {
    const targetState = !allPeersMuted;
    setMutedPeers(() => {
      const next: Record<string, boolean> = {};
      for (const uid of otherUids) {
        next[uid] = targetState;
        const audioEl = remoteAudiosRef.current.get(uid);
        if (audioEl) audioEl.muted = targetState;
      }
      return next;
    });
  }, [allPeersMuted, otherUids]);

  // Cleanup on unmount or room change
  useEffect(() => {
    return () => {
      leaveVoice();
    };
  }, [leaveVoice, roomId]);

  return {
    voiceJoined,
    micActive,
    isSelfMuted,
    mutedPeers,
    allPeersMuted,
    peerStates,
    speakingUids,
    voiceError,
    joinVoice,
    leaveVoice,
    toggleSelfMute,
    toggleMutePeer,
    toggleMuteAllPeers,
  };
}
