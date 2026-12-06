import type { PresetMelodyId } from '../types/gift';

interface MelodyNote {
  freq: number;
  startBeat: number;
  durBeats: number;
  gain?: number;
}

interface MelodyScore {
  bpm: number;
  totalBeats: number;
  notes: MelodyNote[];
}

// Gentle, warm music-box / electric-piano scores (frequencies in Hz)
const SCORES: Record<PresetMelodyId, MelodyScore> = {
  'birthday-chime': {
    bpm: 92,
    totalBeats: 32,
    notes: [
      // Gentle warm music box birthday/celebration motif
      { freq: 392.0, startBeat: 0, durBeats: 1.5, gain: 0.14 }, // G4
      { freq: 261.63, startBeat: 0, durBeats: 4, gain: 0.08 }, // C4 bass
      { freq: 392.0, startBeat: 1.5, durBeats: 0.5, gain: 0.12 },
      { freq: 440.0, startBeat: 2, durBeats: 2, gain: 0.15 }, // A4
      { freq: 392.0, startBeat: 4, durBeats: 2, gain: 0.15 }, // G4
      { freq: 523.25, startBeat: 6, durBeats: 2, gain: 0.16 }, // C5
      { freq: 493.88, startBeat: 8, durBeats: 3.5, gain: 0.15 }, // B4
      { freq: 293.66, startBeat: 8, durBeats: 4, gain: 0.08 }, // D4 bass

      { freq: 392.0, startBeat: 12, durBeats: 1.5, gain: 0.14 },
      { freq: 392.0, startBeat: 13.5, durBeats: 0.5, gain: 0.12 },
      { freq: 440.0, startBeat: 14, durBeats: 2, gain: 0.15 },
      { freq: 392.0, startBeat: 16, durBeats: 2, gain: 0.15 },
      { freq: 196.0, startBeat: 16, durBeats: 4, gain: 0.08 },
      { freq: 587.33, startBeat: 18, durBeats: 2, gain: 0.16 }, // D5
      { freq: 523.25, startBeat: 20, durBeats: 3.5, gain: 0.16 }, // C5

      { freq: 392.0, startBeat: 24, durBeats: 1.5, gain: 0.14 },
      { freq: 392.0, startBeat: 25.5, durBeats: 0.5, gain: 0.12 },
      { freq: 783.99, startBeat: 26, durBeats: 2, gain: 0.14 }, // G5
      { freq: 659.25, startBeat: 28, durBeats: 2, gain: 0.15 }, // E5
      { freq: 523.25, startBeat: 30, durBeats: 2, gain: 0.15 }, // C5
      { freq: 329.63, startBeat: 28, durBeats: 4, gain: 0.08 },
    ],
  },
  'warm-lullaby': {
    bpm: 76,
    totalBeats: 32,
    notes: [
      { freq: 261.63, startBeat: 0, durBeats: 4, gain: 0.08 }, // C4
      { freq: 329.63, startBeat: 0.5, durBeats: 3.5, gain: 0.07 }, // E4
      { freq: 523.25, startBeat: 1, durBeats: 2, gain: 0.14 }, // C5
      { freq: 587.33, startBeat: 3, durBeats: 1, gain: 0.13 }, // D5
      { freq: 659.25, startBeat: 4, durBeats: 3, gain: 0.15 }, // E5
      { freq: 220.0, startBeat: 4, durBeats: 4, gain: 0.08 }, // A3
      { freq: 523.25, startBeat: 7, durBeats: 1, gain: 0.12 }, // C5

      { freq: 440.0, startBeat: 8, durBeats: 3, gain: 0.14 }, // A4
      { freq: 174.61, startBeat: 8, durBeats: 4, gain: 0.08 }, // F3
      { freq: 349.23, startBeat: 9, durBeats: 3, gain: 0.07 }, // F4
      { freq: 493.88, startBeat: 11, durBeats: 1, gain: 0.13 }, // B4
      { freq: 523.25, startBeat: 12, durBeats: 3.5, gain: 0.15 }, // C5
      { freq: 196.0, startBeat: 12, durBeats: 4, gain: 0.08 }, // G3

      { freq: 659.25, startBeat: 16, durBeats: 2, gain: 0.15 },
      { freq: 587.33, startBeat: 18, durBeats: 2, gain: 0.14 },
      { freq: 523.25, startBeat: 20, durBeats: 2, gain: 0.14 },
      { freq: 493.88, startBeat: 22, durBeats: 2, gain: 0.13 },
      { freq: 440.0, startBeat: 24, durBeats: 3, gain: 0.14 },
      { freq: 392.0, startBeat: 27, durBeats: 1, gain: 0.13 },
      { freq: 523.25, startBeat: 28, durBeats: 4, gain: 0.15 },
      { freq: 261.63, startBeat: 28, durBeats: 4, gain: 0.09 },
    ],
  },
  'starlight-waltz': {
    bpm: 88,
    totalBeats: 24,
    notes: [
      { freq: 293.66, startBeat: 0, durBeats: 3, gain: 0.08 },
      { freq: 440.0, startBeat: 0, durBeats: 2, gain: 0.14 },
      { freq: 587.33, startBeat: 2, durBeats: 1, gain: 0.14 },
      { freq: 659.25, startBeat: 3, durBeats: 2, gain: 0.15 },
      { freq: 587.33, startBeat: 5, durBeats: 1, gain: 0.13 },
      { freq: 523.25, startBeat: 6, durBeats: 3, gain: 0.14 },
      { freq: 246.94, startBeat: 6, durBeats: 3, gain: 0.08 },
      { freq: 493.88, startBeat: 9, durBeats: 2, gain: 0.14 },
      { freq: 440.0, startBeat: 11, durBeats: 1, gain: 0.13 },
      { freq: 392.0, startBeat: 12, durBeats: 3, gain: 0.14 },
      { freq: 196.0, startBeat: 12, durBeats: 3, gain: 0.08 },
      { freq: 440.0, startBeat: 15, durBeats: 2, gain: 0.14 },
      { freq: 493.88, startBeat: 17, durBeats: 1, gain: 0.14 },
      { freq: 587.33, startBeat: 18, durBeats: 3, gain: 0.15 },
      { freq: 220.0, startBeat: 18, durBeats: 3, gain: 0.08 },
      { freq: 523.25, startBeat: 21, durBeats: 3, gain: 0.14 },
    ],
  },
  'golden-hour': {
    bpm: 80,
    totalBeats: 24,
    notes: [
      { freq: 349.23, startBeat: 0, durBeats: 4, gain: 0.08 },
      { freq: 440.0, startBeat: 0.5, durBeats: 1.5, gain: 0.13 },
      { freq: 523.25, startBeat: 2, durBeats: 2, gain: 0.14 },
      { freq: 659.25, startBeat: 4, durBeats: 2.5, gain: 0.15 },
      { freq: 587.33, startBeat: 6.5, durBeats: 1.5, gain: 0.13 },
      { freq: 329.63, startBeat: 6, durBeats: 4, gain: 0.08 },
      { freq: 523.25, startBeat: 8, durBeats: 3, gain: 0.14 },
      { freq: 493.88, startBeat: 11, durBeats: 1, gain: 0.12 },
      { freq: 440.0, startBeat: 12, durBeats: 2.5, gain: 0.14 },
      { freq: 293.66, startBeat: 12, durBeats: 4, gain: 0.08 },
      { freq: 392.0, startBeat: 14.5, durBeats: 1.5, gain: 0.13 },
      { freq: 440.0, startBeat: 16, durBeats: 2, gain: 0.14 },
      { freq: 523.25, startBeat: 18, durBeats: 2, gain: 0.14 },
      { freq: 587.33, startBeat: 20, durBeats: 4, gain: 0.15 },
      { freq: 261.63, startBeat: 20, durBeats: 4, gain: 0.08 },
    ],
  },
};

export function playSoftChime(type: 'tap' | 'unlock' | 'bloom' = 'tap') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const freqs =
      type === 'unlock'
        ? [523.25, 659.25, 783.99, 1046.5]
        : type === 'bloom'
          ? [587.33, 739.99, 880]
          : [660];

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      gain.gain.setValueAtTime(0.001, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.07, now + idx * 0.06 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.4);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Audio playback may be restricted prior to user gesture
  }
}

export class MelodySynthEngine {
  private ctx: AudioContext | null = null;
  private timerId: number | null = null;
  private isPlaying = false;
  private melodyId: PresetMelodyId = 'warm-lullaby';
  private elapsedSec = 0;
  private lastTickAt = 0;
  private nextNoteIndex = 0;
  private loopCount = 0;
  private onProgress?: (currentSec: number, durationSec: number) => void;

  constructor(onProgress?: (currentSec: number, durationSec: number) => void) {
    this.onProgress = onProgress;
  }

  public getDurationSec(melodyId: PresetMelodyId): number {
    const score = SCORES[melodyId] || SCORES['warm-lullaby'];
    return (score.totalBeats * 60) / score.bpm;
  }

  public start(melodyId: PresetMelodyId, startAtSec = 0) {
    this.stop();
    this.melodyId = melodyId;
    const score = SCORES[melodyId] || SCORES['warm-lullaby'];
    const duration = this.getDurationSec(melodyId);
    this.elapsedSec = Math.max(0, Math.min(startAtSec, duration - 0.1));

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.isPlaying = true;
    this.lastTickAt = performance.now();
    this.loopCount = 0;

    const currentBeat = (this.elapsedSec * score.bpm) / 60;
    this.nextNoteIndex = score.notes.findIndex((n) => n.startBeat >= currentBeat);
    if (this.nextNoteIndex === -1) this.nextNoteIndex = score.notes.length;

    this.timerId = window.setInterval(() => this.tick(), 50);
  }

  private tick() {
    if (!this.isPlaying || !this.ctx) return;
    const score = SCORES[this.melodyId] || SCORES['warm-lullaby'];
    const duration = this.getDurationSec(this.melodyId);
    const nowPerf = performance.now();
    const dt = (nowPerf - this.lastTickAt) / 1000;
    this.lastTickAt = nowPerf;
    this.elapsedSec += dt;

    if (this.elapsedSec >= duration) {
      this.elapsedSec = this.elapsedSec % duration;
      this.nextNoteIndex = 0;
      this.loopCount += 1;
    }

    const currentBeat = (this.elapsedSec * score.bpm) / 60;
    while (
      this.nextNoteIndex < score.notes.length &&
      score.notes[this.nextNoteIndex].startBeat <= currentBeat + 0.12
    ) {
      this.triggerNote(score.notes[this.nextNoteIndex], score.bpm);
      this.nextNoteIndex += 1;
    }

    this.onProgress?.(this.elapsedSec, duration);
  }

  private triggerNote(note: MelodyNote, bpm: number) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const durSec = (note.durBeats * 60) / bpm;
    const osc = this.ctx.createOscillator();
    const harmonic = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(note.freq, now);

    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(note.freq * 2, now);

    const harmGain = this.ctx.createGain();
    harmGain.gain.setValueAtTime(0.18, now);

    const peak = note.gain ?? 0.13;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec * 0.95);

    osc.connect(gain);
    harmonic.connect(harmGain);
    harmGain.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + durSec + 0.05);
    harmonic.stop(now + durSec + 0.05);
  }

  public stop() {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
