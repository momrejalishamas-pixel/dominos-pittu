import { SoundSettings } from '../types/domino';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationMs: number,
  volume: number,
  type: OscillatorType = 'triangle',
  delayMs = 0
) {
  const ctx = getCtx();
  if (!ctx || volume <= 0) return;

  const startTime = ctx.currentTime + delayMs / 1000;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);

  const level = Math.min(0.35, (volume / 100) * 0.28);
  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.exponentialRampToValueAtTime(level, startTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + durationMs / 1000);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + durationMs / 1000 + 0.02);
}

export function playTileClack(sound: SoundSettings, vibration: boolean) {
  if (vibration && typeof navigator !== 'undefined' && navigator.vibrate) {
    navigator.vibrate(14);
  }
  if (!sound.masterEnabled || !sound.tileClack) return;
  playTone(720, 45, sound.volume, 'square', 0);
  playTone(460, 35, sound.volume * 0.7, 'triangle', 12);
}

export function playPointChime(sound: SoundSettings, vibration: boolean) {
  if (vibration && typeof navigator !== 'undefined' && navigator.vibrate) {
    navigator.vibrate(22);
  }
  if (!sound.masterEnabled || !sound.pointChime) return;
  playTone(523.25, 110, sound.volume, 'sine', 0);
  playTone(659.25, 140, sound.volume, 'sine', 75);
}

export function playMitFanfare(sound: SoundSettings, vibration: boolean) {
  if (vibration && typeof navigator !== 'undefined' && navigator.vibrate) {
    navigator.vibrate([25, 40, 45]);
  }
  if (!sound.masterEnabled || !sound.mitFanfare) return;
  playTone(523.25, 110, sound.volume, 'triangle', 0);
  playTone(659.25, 110, sound.volume, 'triangle', 90);
  playTone(783.99, 140, sound.volume, 'triangle', 180);
  playTone(1046.5, 240, sound.volume, 'triangle', 270);
}

export function playVictoryFanfare(sound: SoundSettings, vibration: boolean) {
  if (vibration && typeof navigator !== 'undefined' && navigator.vibrate) {
    navigator.vibrate([40, 60, 40, 60, 90]);
  }
  if (!sound.masterEnabled || !sound.victoryFanfare) return;
  playTone(523.25, 140, sound.volume, 'triangle', 0);
  playTone(659.25, 140, sound.volume, 'triangle', 120);
  playTone(783.99, 160, sound.volume, 'triangle', 240);
  playTone(1046.5, 360, sound.volume, 'triangle', 380);
}
