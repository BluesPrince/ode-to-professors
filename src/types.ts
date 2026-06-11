/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ScaleMode = 'fibonacci' | 'chromatic' | 'major' | 'minor' | 'pentatonic_major' | 'pentatonic_minor';

export type ArpMode = 'OFF' | 'UP' | 'DN' | 'U/D' | 'RND' | 'CHD';

export type GateMode = 'normal' | 'hard_gate' | 'hold';

export type GhostMovementMode = 'random_jump' | 'linear_morph';

export interface Presets {
  [key: string]: SynthPreset;
}

export interface SynthPreset {
  name: string;
  isCustom?: boolean;
  // Controls
  bpm: number;
  scaleMode: ScaleMode;
  keyRoot: number; // 0 to 11 (C to B)
  octaveShift: number; // -2 to 2
  
  // Carrier Operator
  carrierRatio: number;
  carrierDetune: number; // in cents (-100 to 100)
  carrierAttack: number;
  carrierDecay: number;
  carrierSustain: number;
  carrierRelease: number;
  
  // Carrier LFO
  lfoRate: number;
  lfoDepth: number;
  lfoType: 'sine' | 'triangle' | 'sawtooth' | 'square';

  // Modulator Operator
  modRatio: number;
  modAttack: number;
  modDecay: number;
  modSustain: number;
  modRelease: number;
  modIndex: number; // Modulation index / index of modulation (depth)
  
  // Modulator Pitch Envelope
  modPitchAttack: number;
  modPitchRelease: number;
  modPitchDepth: number; // in semitones (-24 to 24)

  // Master FX
  masterVolume: number; // 0 to 1
  delayTime: number; // seconds
  delayMix: number; // 0 to 100 %
  chorusDepth: number; // 0 to 100 %
  chorusRate: number; // Hz
  panSpeed: number; // Hz
  panFibonacciMode: boolean;
  reverbSize: number; // Room size 0 to 1
  reverbDamping: number; // Hz / filter values
  reverbMix: number; // 0 to 100 %
  reverbPreDelay: number; // ms

  // Arpeggiator
  arpMode: ArpMode;
  arpBpm: number;
  arpGate: number; // 0.1 to 1.0 (duration)
  maxPolyphony: number;

  // Visuals
  particleScale: number;
  particleSpeed: number;
  colorIntensity: number;
  backgroundOpacity: number;
  trailLength: number; // 0.05 to 0.95
  visualMode: 'spiral' | '3d_spectrogram' | 'both';

  // Phrase / Section Mode
  phraseEnable: boolean;
  sectionLength: number; // in bars (e.g. 1 to 8)
  fadeInTime: number; // seconds
  fadeOutTime: number; // seconds
  gateMode: GateMode;
  silenceInterval: number; // seconds

  // Ghost Mode Configuration
  ghostEnable: boolean;
  ghostMovementMode: GhostMovementMode;
  ghostRate: number; // rate (moves / sec)
  ghostRateMin: number;
  ghostRateMax: number;
  ghostEnabledSliders: { [key: string]: boolean };
}

export interface NoteInfo {
  note: string;
  freq: number;
  midi: number;
  velocity: number;
  time?: number;
}
