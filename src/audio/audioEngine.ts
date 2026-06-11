/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SynthPreset, ArpMode, ScaleMode } from '../types';
import { Csound, CsoundObj } from '@csound/browser';

export const DEFAULT_CSOUND_ORC = `; === Csound Default Live-Coding Orchestra ===
; Real-time control channels map to UI sliders:
; "volume", "cutoff", "resonance", "modIndex", "lfoRate", "lfoDepth"

sr = 44100
ksmps = 32
nchnls = 2
0dbfs = 1

; Instrument 1: Dynamic Morphing Sound Generator
instr 1
  ifreq = p4
  ivel = (p5 > 0 ? p5 : 0.8)
  
  ; Control channels updated real-time by UI sliders
  kVol chnget "volume"
  kCutoff chnget "cutoff"
  kRes chnget "resonance"
  kModIndex chnget "modIndex"
  kLfoRate chnget "lfoRate"
  kLfoDepth chnget "lfoDepth"

  ; ADSR envelopes
  iAtt = (p6 > 0 ? p6 : 0.05)
  iDec = (p7 > 0 ? p7 : 0.4)
  iSus = (p8 >= 0 ? p8 : 0.6)
  iRel = (p9 > 0 ? p9 : 0.8)
  kAmpEnv madsr iAtt, iDec, iSus, iRel

  ; Pitch LFO Modulation
  kLfo oscili kLfoDepth * 10, kLfoRate

  ; Synthesizer Core: FM synthesis carrier-modulator pair
  amod oscili ifreq * kModIndex, ifreq * 2.0
  acar oscili ivel * kVol, ifreq + kLfo + amod

  ; Resonant lowpass filter
  kFilt = (kCutoff > 100 ? kCutoff : 1200)
  kResLimit = (kRes >= 0 && kRes <= 0.95 ? kRes : 0.5)
  afilt moogladder acar, kFilt, kResLimit

  ; Output Stereo
  aOut = afilt * kAmpEnv
  outs aOut, aOut
endin
`;

interface ActiveVoice {
  midiNote: number;
  carrierOsc: OscillatorNode;
  carrierGain: GainNode;
  modOsc: OscillatorNode;
  modGain: GainNode;
  lfoGainNode: GainNode;
  startTime: number;
}

export class FMEngine {
  // Csound audio engine states
  public csound: CsoundObj | null = null;
  public isCsoundEnabled = false;
  public isCsoundInitializing = false;
  public csoundLogs: string[] = [];
  private onLogCallback: ((msg: string) => void) | null = null;
  public csoundCode: string = DEFAULT_CSOUND_ORC;

  // Web Audio Context
  public ctx: AudioContext | null = null;
  private isInitialized = false;


  // Active polyphonic voices
  private voices: Map<number, ActiveVoice> = new Map();

  // Master Chain Nodes
  private masterVolumeNode: GainNode | null = null;
  private limiterNode: DynamicsCompressorNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedbackNode: GainNode | null = null;
  private delayMixNode: GainNode | null = null;
  private chorusDelayNode: DelayNode | null = null;
  private chorusLfo: OscillatorNode | null = null;
  private chorusLfoGain: GainNode | null = null;
  private chorusMixNode: GainNode | null = null;
  private panNode: StereoPannerNode | null = null;
  private reverbPreDelayNode: DelayNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbMixNode: GainNode | null = null;
  public analyserNode: AnalyserNode | null = null;

  // Global LFO for Carrier Modulation
  private globalLfo: OscillatorNode | null = null;
  private globalLfoGain: GainNode | null = null;

  // Synth State parameters
  private params!: SynthPreset;

  // Arpeggiator scheduling states
  private arpActiveNotes: number[] = [];
  private currentArpIndex = 0;
  private nextNoteTime = 0.0;
  private schedulerTimerId: any = null;
  private arpHeldNotes: Set<number> = new Set();
  
  // Phrase Sequencer states
  private phraseTimerId: any = null;
  private currentPhraseStep = 0;
  private phraseBaseInterval = 1.0; // seconds per beat/note
  private phraseMidiSeq: number[] = [];
  private isPhrasePlaying = false;
  private nextPhraseEventTime = 0;

  // Callback to update UI with currently playing notes
  private onNotePlayCallback: ((note: { midi: number; active: boolean; freq: number; name: string }) => void) | null = null;

  constructor() {
    // Lazily initialized upon user start
  }

  public init(initialPreset: SynthPreset) {
    if (this.isInitialized) return;
    this.params = initialPreset;
  }

  // Set the Note play UI feedback callback
  public setOnNotePlay(callback: (note: { midi: number; active: boolean; freq: number; name: string }) => void) {
    this.onNotePlayCallback = callback;
  }

  public setLogCallback(callback: (msg: string) => void) {
    this.onLogCallback = callback;
  }

  public async initCsound(): Promise<boolean> {
    if (this.csound) return true;
    if (this.isCsoundInitializing) return false;
    
    this.isCsoundInitializing = true;
    this.addLog("Initializing Csound WASM Engine...");

    try {
      // Lazy load standard AudioContext
      await this.ensureStarted();
      
      // Initialize Csound in main thread - no Web Worker needed, bypassing SharedArrayBuffer browser iframe limitations!
      const csoundObj = await Csound({
        audioContext: this.ctx!,
        useWorker: false,
        autoConnect: true
      });

      if (!csoundObj) {
        throw new Error("Failed to create Csound object");
      }

      this.csound = csoundObj;
      
      // Register console logger callbacks
      this.csound.on('message', (msg: string) => {
        // Strip trailing newlines for clean display in GUI terminal
        const cleanMsg = msg.replace(/\r?\n$/, "");
        if (cleanMsg) {
          this.csoundLogs.push(cleanMsg);
          // Limit storage size to prevent memory leaks
          if (this.csoundLogs.length > 500) {
            this.csoundLogs.shift();
          }
          if (this.onLogCallback) {
            this.onLogCallback(cleanMsg);
          }
        }
      });

      this.addLog("Csound compiler callbacks registered successfully.");
      
      // Mount the initial orchestra code & compile it
      await this.compileCsound(this.csoundCode);
      
      this.isCsoundInitializing = false;
      this.isCsoundEnabled = true;
      this.addLog("Csound WASM Audio Engine started and active.");
      
      // Sync initial control channel state
      this.syncCsoundControlChannels();

      // Connect Csound AudioNode to analyser to enable the visualizers!
      const node = await this.csound.getNode();
      if (node && this.analyserNode) {
        node.connect(this.analyserNode);
      }

      return true;
    } catch (e: any) {
      this.isCsoundInitializing = false;
      this.addLog(`CSOUND CRITICAL ERROR: ${e?.message || e}`);
      console.error(e);
      return false;
    }
  }

  public async compileCsound(code: string): Promise<boolean> {
    this.csoundCode = code;
    if (!this.csound) return false;
    
    this.addLog("Compiling Orchestra Code...");
    try {
      await this.csound.reset();
      const codeWithDefaults = `
; Custom Live Orchestra compiled live
${code}
      `;
      // Compile orchestra strings
      const res = await this.csound.compileOrc(codeWithDefaults);
      this.addLog(`Csound compiled with status code: ${res}`);
      
      // Restart execution
      await this.csound.start();
      await this.csound.perform();
      
      // Connect to analyser Node
      const node = await this.csound.getNode();
      if (node && this.analyserNode) {
        node.connect(this.analyserNode);
      }
      
      // Sync channels
      this.syncCsoundControlChannels();
      return true;
    } catch (e: any) {
      this.addLog(`COMPILATION ERROR: ${e?.message || e}`);
      return false;
    }
  }

  public syncCsoundControlChannels() {
    if (!this.csound || !this.isCsoundEnabled) return;
    
    const vol = this.params?.masterVolume !== undefined ? this.params.masterVolume : 0.8;
    this.csound.setControlChannel('volume', vol);
    
    const cutoff = 150 + ((this.params?.modIndex || 4) * 450) + ((this.params?.lfoDepth || 10) * 40);
    this.csound.setControlChannel('cutoff', cutoff);
    
    const res = this.params?.reverbDamping !== undefined ? this.params.reverbDamping : 0.45;
    this.csound.setControlChannel('resonance', res);
    
    const modIdx = this.params?.modIndex !== undefined ? this.params.modIndex : 4.8;
    this.csound.setControlChannel('modIndex', modIdx);

    const lfoRate = this.params?.lfoRate !== undefined ? this.params.lfoRate : 3.5;
    this.csound.setControlChannel('lfoRate', lfoRate);

    const lfoDepth = this.params?.lfoDepth !== undefined ? this.params.lfoDepth : 18;
    this.csound.setControlChannel('lfoDepth', lfoDepth * 2);

    const carrierRatio = this.params?.carrierRatio !== undefined ? this.params.carrierRatio : 1.618;
    this.csound.setControlChannel('carrierRatio', carrierRatio);

    const modRatio = this.params?.modRatio !== undefined ? this.params.modRatio : 3.0;
    this.csound.setControlChannel('modRatio', modRatio);
  }

  private addLog(msg: string) {
    const formatted = `[SYS_${new Date().toLocaleTimeString()}] ${msg}`;
    this.csoundLogs.push(formatted);
    if (this.onLogCallback) {
      this.onLogCallback(formatted);
    }
  }

  // Ensure AudioContext is booted & resume-guarded
  public async ensureStarted(): Promise<AudioContext> {
    if (!this.ctx) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioContextClass();
      this.buildAudioGraph();
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    return this.ctx;
  }

  private buildAudioGraph() {
    const ctx = this.ctx;
    if (!ctx) return;

    // 1. Analyser Node (placed at end of effect chain)
    this.analyserNode = ctx.createAnalyser();
    this.analyserNode.fftSize = 512;

    // 2. Limiter Nodes
    this.limiterNode = ctx.createDynamicsCompressor();
    this.limiterNode.threshold.setValueAtTime(-1, ctx.currentTime); // -1dB threshold
    this.limiterNode.knee.setValueAtTime(0, ctx.currentTime);
    this.limiterNode.ratio.setValueAtTime(20, ctx.currentTime);
    this.limiterNode.attack.setValueAtTime(0.003, ctx.currentTime); // 3ms fast attack
    this.limiterNode.release.setValueAtTime(0.08, ctx.currentTime); // 80ms decay release

    // 3. Master volume Node
    this.masterVolumeNode = ctx.createGain();
    this.masterVolumeNode.gain.setValueAtTime(this.params.masterVolume, ctx.currentTime);

    // 4. Stereo Delay
    this.delayNode = ctx.createDelay(2.0);
    this.delayNode.delayTime.setValueAtTime(this.params.delayTime, ctx.currentTime);
    this.delayFeedbackNode = ctx.createGain();
    this.delayFeedbackNode.gain.setValueAtTime(0.40, ctx.currentTime); // feedback gain 40%
    this.delayMixNode = ctx.createGain();
    this.delayMixNode.gain.setValueAtTime(this.params.delayMix / 100, ctx.currentTime);

    // delay feedback loop
    this.delayNode.connect(this.delayFeedbackNode);
    this.delayFeedbackNode.connect(this.delayNode);

    // 5. Chorus Engine
    this.chorusDelayNode = ctx.createDelay(0.1);
    this.chorusDelayNode.delayTime.setValueAtTime(0.015, ctx.currentTime); // 15ms default base delay
    this.chorusLfo = ctx.createOscillator();
    this.chorusLfo.frequency.setValueAtTime(this.params.chorusRate, ctx.currentTime);
    this.chorusLfoGain = ctx.createGain();
    this.chorusLfoGain.gain.setValueAtTime((this.params.chorusDepth / 100) * 0.003, ctx.currentTime); // depth mapping
    this.chorusLfo.connect(this.chorusLfoGain);
    this.chorusLfoGain.connect(this.chorusDelayNode.delayTime);
    this.chorusLfo.start();

    this.chorusMixNode = ctx.createGain();
    this.chorusMixNode.gain.setValueAtTime(this.params.chorusDepth / 100, ctx.currentTime);

    // 6. Stereo Width & Panning
    this.panNode = ctx.createStereoPanner();
    this.panNode.pan.setValueAtTime(0, ctx.currentTime);

    // 7. Reverb node
    this.reverbPreDelayNode = ctx.createDelay(1.0);
    this.reverbPreDelayNode.delayTime.setValueAtTime(this.params.reverbPreDelay / 1000, ctx.currentTime);
    this.reverbNode = ctx.createConvolver();
    this.reverbMixNode = ctx.createGain();
    this.reverbMixNode.gain.setValueAtTime(this.params.reverbMix / 100, ctx.currentTime);

    // Rebuild Reverb impulse buffer Programmatically
    this.rebuildReverbBuffer();

    // 8. Global LFO for Carrier Modulation
    this.globalLfo = ctx.createOscillator();
    this.globalLfo.frequency.setValueAtTime(this.params.lfoRate, ctx.currentTime);
    this.globalLfoGain = ctx.createGain();
    this.globalLfoGain.gain.setValueAtTime(this.params.lfoDepth, ctx.currentTime);
    this.globalLfo.connect(this.globalLfoGain);
    this.globalLfo.start();

    // CONNECT SIGNAL DRY/WET MATRIX FLOW
    // [Wet routing branch points]
    const effectsInputNode = ctx.createGain();
    effectsInputNode.gain.setValueAtTime(1.0, ctx.currentTime);

    // DRY FLOW Path
    // effectsInputNode -> Master Mix
    const masterMixNode = ctx.createGain();
    masterMixNode.gain.setValueAtTime(1.0, ctx.currentTime);
    effectsInputNode.connect(masterMixNode);

    // DELAY WET FLOW
    effectsInputNode.connect(this.delayNode);
    this.delayNode.connect(this.delayMixNode);
    this.delayMixNode.connect(masterMixNode);

    // CHORUS WET FLOW
    effectsInputNode.connect(this.chorusDelayNode);
    this.chorusDelayNode.connect(this.chorusMixNode);
    this.chorusMixNode.connect(masterMixNode);

    // PAN FLOW right after effects sum
    // masterMixNode -> PanNode
    masterMixNode.connect(this.panNode);

    // REVERB FLOW (Tapped after Panner)
    // panNode -> pre-delay -> Reverb -> ReverbMix -> endSum Node
    const endSumNode = ctx.createGain();
    endSumNode.gain.setValueAtTime(1.0, ctx.currentTime);
    
    this.panNode.connect(endSumNode); // dry from pan
    this.panNode.connect(this.reverbPreDelayNode);
    this.reverbPreDelayNode.connect(this.reverbNode);
    this.reverbNode.connect(this.reverbMixNode);
    this.reverbMixNode.connect(endSumNode); // wet from reverb

    // End node -> Final Volume -> Limiter -> Analyser -> Output
    endSumNode.connect(this.masterVolumeNode);
    this.masterVolumeNode.connect(this.limiterNode);
    this.limiterNode.connect(this.analyserNode);
    this.analyserNode.connect(ctx.destination);

    // Store this input node of the entire master FX strip
    (this as any).effectsInput = effectsInputNode;

    this.isInitialized = true;
    this.startPanningModulation();
  }

  // Dynamically configure effects on slider movements
  public updateParams(newParams: SynthPreset) {
    this.params = { ...newParams };
    
    if (this.isCsoundEnabled && this.csound) {
      this.syncCsoundControlChannels();
    }

    const ctx = this.ctx;
    if (!ctx || !this.isInitialized) return;

    const t = ctx.currentTime;

    // Volume & limiter
    if (this.masterVolumeNode) {
      this.masterVolumeNode.gain.setTargetAtTime(this.params.masterVolume, t, 0.01);
    }

    // Delay
    if (this.delayNode) {
      this.delayNode.delayTime.setTargetAtTime(Math.max(0.01, this.params.delayTime), t, 0.05);
    }
    if (this.delayMixNode) {
      this.delayMixNode.gain.setTargetAtTime(this.params.delayMix / 100, t, 0.02);
    }

    // Chorus
    if (this.chorusLfo) {
      this.chorusLfo.frequency.setTargetAtTime(this.params.chorusRate, t, 0.05);
    }
    if (this.chorusLfoGain) {
      this.chorusLfoGain.gain.setValueAtTime((this.params.chorusDepth / 100) * 0.003, t);
    }
    if (this.chorusMixNode) {
      this.chorusMixNode.gain.setTargetAtTime(this.params.chorusDepth / 100, t, 0.02);
    }

    // Reverb Pre-Delay and Mix
    if (this.reverbPreDelayNode) {
      this.reverbPreDelayNode.delayTime.setTargetAtTime(this.params.reverbPreDelay / 1000, t, 0.05);
    }
    if (this.reverbMixNode) {
      this.reverbMixNode.gain.setTargetAtTime(this.params.reverbMix / 100, t, 0.02);
    }

    // Global Carrier LFO rate/depth
    if (this.globalLfo) {
      this.globalLfo.frequency.setTargetAtTime(this.params.lfoRate, t, 0.05);
    }
    if (this.globalLfoGain) {
      this.globalLfoGain.gain.setTargetAtTime(this.params.lfoDepth, t, 0.05);
    }

    // Rebuilding Reverb programmatically contains throttle to prevent overhead glitches
    this.rebuildReverbBuffer();

    // Dynamically update active voices
    const carrierRatio = this.params.carrierRatio;
    const modRatio = this.params.modRatio;
    const modIndex = this.params.modIndex;

    this.voices.forEach((voice) => {
      const baseFreq = this.midiNoteToFrequency(voice.midiNote);
      const carrierFreq = baseFreq * carrierRatio;
      const modFreq = baseFreq * modRatio;

      voice.carrierOsc.frequency.setTargetAtTime(carrierFreq, t, 0.02);
      voice.modOsc.frequency.setTargetAtTime(modFreq, t, 0.02);
      
      // Update modulator peak gain based on index
      voice.modGain.gain.setTargetAtTime(modFreq * modIndex, t, 0.02);
    });
  }

  // Programmatic Algorithmic Reverb Impulse Response generator
  private rebuildReverbBuffer() {
    const ctx = this.ctx;
    if (!ctx || !this.reverbNode) return;

    // Check if the reverb parameters are dampening dry wet or Room Size
    const duration = 0.1 + this.params.reverbSize * 3.9; // 0.1s to 4.0s reverb time
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);

    // Reuse existing buffer size if already correct, to save CPU re-allocations
    if (this.reverbNode.buffer && this.reverbNode.buffer.length === length) {
      return; 
    }

    try {
      const buffer = ctx.createBuffer(2, length, sampleRate);
      const left = buffer.getChannelData(0);
      const right = buffer.getChannelData(1);

      // dampening scale: 0 is dark, 1 is bright
      const dampingFactor = Math.max(0.01, 1.0 - this.params.reverbDamping);

      let lpL = 0;
      let lpR = 0;

      for (let i = 0; i < length; i++) {
        let noiseL = Math.random() * 2 - 1;
        let noiseR = Math.random() * 2 - 1;

        // Apply 1-pole Low Pass recursive filter for damping
        lpL = lpL + dampingFactor * (noiseL - lpL);
        lpR = lpR + dampingFactor * (noiseR - lpR);

        // Exponential volume decay over duration
        const t = i / sampleRate;
        const decay = Math.exp(-6 * t / duration); // -60dB decay

        left[i] = lpL * decay;
        right[i] = lpR * decay;
      }

      this.reverbNode.buffer = buffer;
    } catch (e) {
      console.warn("Could not generate convolver reverb buffer", e);
    }
  }

  // Panning movement routine (supports standard continuous or Fibonacci speed cycle)
  private startPanningModulation() {
    const updatePan = () => {
      const ctx = this.ctx;
      if (!ctx || !this.isInitialized || !this.panNode) {
        requestAnimationFrame(updatePan);
        return;
      }

      const t = ctx.currentTime;
      let panVal = 0;
      const speed = this.params.panSpeed;

      if (this.params.panFibonacciMode) {
        // Poetic Golden Ratio Phase shift modulation
        // Using compounding mathematical ratios (Math.sin(t * w) * Math.sin(t * w * ϕ)
        const phi = 1.618033988749895;
        const angle = t * speed * Math.PI * 2;
        panVal = Math.sin(angle) * Math.cos(angle * phi);
      } else {
        // Standard continuous LFO cycle
        const angle = t * speed * Math.PI * 2;
        panVal = Math.sin(angle);
      }

      // bound pan
      panVal = Math.max(-1.0, Math.min(1.0, panVal));
      this.panNode.pan.setValueAtTime(panVal, t);

      requestAnimationFrame(updatePan);
    };

    updatePan();
  }

  // Convert MIDI note number to Hz
  private midiNoteToFrequency(midiNote: number): number {
    return 440 * Math.pow(2, (midiNote - 69) / 12);
  }

  // Dynamic naming of note pitches
  public getNoteName(midiNote: number): string {
    const notes = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const octave = Math.floor(midiNote / 12) - 1;
    const noteName = notes[midiNote % 12];
    return `${noteName}${octave}`;
  }

  // VOICE KEY DOWN (trigger FM Operators note)
  public noteOn(midiNote: number, velocity: number = 0.8, time: number = 0) {
    if (this.isCsoundEnabled && this.csound) {
      const keyMidiWithOctave = midiNote + (this.params.octaveShift * 12);
      const baseFreq = this.midiNoteToFrequency(keyMidiWithOctave);
      
      const att = this.params.carrierAttack;
      const dec = this.params.carrierDecay;
      const sus = this.params.carrierSustain;
      const rel = this.params.carrierRelease;
      
      // Trigger a held Csound note. Held notes are keyed by MIDI note fractional instrument tag e.g. 1.60
      this.csound.inputMessage(`i 1.${midiNote} 0 -1 ${baseFreq} ${velocity} ${att} ${dec} ${sus} ${rel}`);
      
      if (this.onNotePlayCallback) {
        this.onNotePlayCallback({
          midi: midiNote,
          active: true,
          freq: parseFloat(baseFreq.toFixed(1)),
          name: this.getNoteName(keyMidiWithOctave)
        });
      }
      return;
    }

    this.ensureStarted().then((ctx) => {
      const now = time > 0 ? time : ctx.currentTime;

      // Polyphony voice limits
      if (this.voices.size >= this.params.maxPolyphony) {
        // Voice steal: stop the oldest voice
        const oldestMidi = this.voices.keys().next().value;
        if (oldestMidi !== undefined) {
          this.noteOff(oldestMidi, now);
        }
      }

      // If note is already playing, release it first to avoid double notes
      if (this.voices.has(midiNote)) {
        this.noteOff(midiNote, now);
      }

      // Setup Operators base frequency
      const keyMidiWithOctave = midiNote + (this.params.octaveShift * 12);
      const baseFreq = this.midiNoteToFrequency(keyMidiWithOctave);
      
      const carrierFreq = baseFreq * this.params.carrierRatio;
      const modFreq = baseFreq * this.params.modRatio;

      // 1. CARRIER Operator
      const carrierOsc = ctx.createOscillator();
      carrierOsc.type = 'sine'; // Pure FM carrier
      carrierOsc.frequency.setValueAtTime(carrierFreq, now);
      carrierOsc.detune.setValueAtTime(this.params.carrierDetune, now);

      // Carrier Gain (Amplifier)
      const carrierGain = ctx.createGain();
      carrierGain.gain.setValueAtTime(0.0001, now); // start silent to prevent clicks

      // Connect LFO (global lfo gain connects to carrier freq)
      if (this.globalLfoGain) {
        this.globalLfoGain.connect(carrierOsc.frequency);
      }

      // 2. MODULATOR Operator
      const modOsc = ctx.createOscillator();
      modOsc.type = 'sine'; // Modulator wave
      modOsc.frequency.setValueAtTime(modFreq, now);

      // Modulator gain represents Modulation index * Modulator frequency
      const modGain = ctx.createGain();
      modGain.gain.setValueAtTime(0.0001, now);

      // Pitch Envelope applied on Modulator
      // Attack, Release, Depth in semitones (map semitones depth into modulator detune)
      const pitchAttackSecs = this.params.modPitchAttack;
      const pitchDepthCents = this.params.modPitchDepth * 100;
      
      modOsc.detune.setValueAtTime(0, now);
      if (pitchAttackSecs > 0) {
        modOsc.detune.linearRampToValueAtTime(pitchDepthCents, now + pitchAttackSecs);
      } else {
        modOsc.detune.setValueAtTime(pitchDepthCents, now);
      }

      // CONNECT FM NODE CONFIG
      // Modulator Osc -> Mod Gain -> Carrier Osc Frequency
      modOsc.connect(modGain);
      modGain.connect(carrierOsc.frequency);

      // Carrier Osc -> Carrier Gain -> Master FX Input
      carrierOsc.connect(carrierGain);
      if ((this as any).effectsInput) {
        carrierGain.connect((this as any).effectsInput);
      }

      // Apply ADSR Envelopes
      
      // Carrier Gain envelope (scaled by note velocity scale)
      const velocityScale = velocity * 0.7; // headroom scaling
      const cAtt = this.params.carrierAttack;
      const cDec = this.params.carrierDecay;
      const cSus = this.params.carrierSustain;
      
      carrierGain.gain.setValueAtTime(0.0001, now);
      // Exponential / Linear transition for fast snappy attacks
      if (cAtt > 0.005) {
        carrierGain.gain.linearRampToValueAtTime(velocityScale, now + cAtt);
      } else {
        carrierGain.gain.setValueAtTime(velocityScale, now);
      }
      
      // Decay down to Sustain
      carrierGain.gain.setValueAtTime(velocityScale, now + cAtt);
      const sustainVolume = velocityScale * cSus;
      if (cDec > 0.005) {
        carrierGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustainVolume), now + cAtt + cDec);
      } else {
        carrierGain.gain.setValueAtTime(Math.max(0.0001, sustainVolume), now + cAtt);
      }

      // Modulator Gain envelope controls dynamic FM sidebands over time
      const mAtt = this.params.modAttack;
      const mDec = this.params.modDecay;
      const mSus = this.params.modSustain;
      const maxModGainVal = Math.max(0.01, modFreq * this.params.modIndex);

      modGain.gain.setValueAtTime(0.0001, now);
      if (mAtt > 0.005) {
        modGain.gain.linearRampToValueAtTime(maxModGainVal, now + mAtt);
      } else {
        modGain.gain.setValueAtTime(maxModGainVal, now);
      }
      
      modGain.gain.setValueAtTime(maxModGainVal, now + mAtt);
      const modSustainGain = maxModGainVal * mSus;
      if (mDec > 0.005) {
        modGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, modSustainGain), now + mAtt + mDec);
      } else {
        modGain.gain.setValueAtTime(Math.max(0.0001, modSustainGain), now + mAtt);
      }

      // Start Oscillators
      carrierOsc.start(now);
      modOsc.start(now);

      // Save voice
      const voice: ActiveVoice = {
        midiNote,
        carrierOsc,
        carrierGain,
        modOsc,
        modGain,
        lfoGainNode: this.globalLfoGain!,
        startTime: now
      };

      this.voices.set(midiNote, voice);

      // Emit Noteplay feedback to UI
      if (this.onNotePlayCallback) {
        this.onNotePlayCallback({
          midi: midiNote,
          active: true,
          freq: parseFloat(baseFreq.toFixed(1)),
          name: this.getNoteName(keyMidiWithOctave)
        });
      }
    });
  }

  // VOICE KEY UP (release triggered note)
  public noteOff(midiNote: number, time: number = 0) {
    if (this.isCsoundEnabled && this.csound) {
      // Release held Csound note. Native Csound releases keyed instrument with negative instrument number tag e.g. i -1.60
      this.csound.inputMessage(`i -1.${midiNote} 0 0`);
      
      if (this.onNotePlayCallback) {
        this.onNotePlayCallback({
          midi: midiNote,
          active: false,
          freq: 0,
          name: ''
        });
      }
      return;
    }

    const voice = this.voices.get(midiNote);
    if (!voice) return;

    const ctx = this.ctx;
    if (!ctx) return;

    const now = time > 0 ? time : ctx.currentTime;

    const carrierReleaseSecs = this.params.carrierRelease;
    const modReleaseSecs = this.params.modRelease;
    const pitchReleaseSecs = this.params.modPitchRelease;

    // Disconnect LFO when releasing to prevent lingering frequency modulation
    try {
      if (this.globalLfoGain) {
        this.globalLfoGain.disconnect(voice.carrierOsc.frequency);
      }
    } catch (e) {}

    // Release Carrier gain envelope
    const carrierGainVal = voice.carrierGain.gain.value;
    voice.carrierGain.gain.cancelScheduledValues(now);
    voice.carrierGain.gain.setValueAtTime(Math.max(0.0001, carrierGainVal), now);
    voice.carrierGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.005, carrierReleaseSecs));

    // Release Modulator gain envelope
    const modGainVal = voice.modGain.gain.value;
    voice.modGain.gain.cancelScheduledValues(now);
    voice.modGain.gain.setValueAtTime(Math.max(0.0001, modGainVal), now);
    voice.modGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.005, modReleaseSecs));

    // Release Modulator pitch envelope (slide back to 0 pitch shift)
    const pitchDetuneVal = voice.modOsc.detune.value;
    voice.modOsc.detune.cancelScheduledValues(now);
    voice.modOsc.detune.setValueAtTime(pitchDetuneVal, now);
    voice.modOsc.detune.linearRampToValueAtTime(0, now + Math.max(0.005, pitchReleaseSecs));

    // Schedule stop after release closes
    const cleanupTime = now + Math.max(carrierReleaseSecs, modReleaseSecs) + 0.1;
    try {
      voice.carrierOsc.stop(cleanupTime);
      voice.modOsc.stop(cleanupTime);
    } catch (e) {}

    // Remove voice from tracker
    this.voices.delete(midiNote);

    // Emit note stop to UI
    if (this.onNotePlayCallback) {
      this.onNotePlayCallback({
        midi: midiNote,
        active: false,
        freq: 0,
        name: ''
      });
    }
  }

  // Release all playing voices instantly
  public releaseAllNotes() {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    
    // Copy notes to flat list to avoid concurrent map modifications
    const noteIds = Array.from(this.voices.keys());
    noteIds.forEach((midi) => {
      this.noteOff(midi, now);
    });
    this.voices.clear();
  }

  // ================= ARPEGGIATOR CORE SCHEDULER =================
  // Keeps arpeggiation strictly in-sync using high-precision Web Audio clock
  public getArpHeldNotes() {
    return this.arpHeldNotes;
  }

  public handleArpKeyDown(midiNote: number) {
    this.arpHeldNotes.add(midiNote);
    this.rebuildArpSequence();
  }

  public handleArpKeyUp(midiNote: number) {
    this.arpHeldNotes.delete(midiNote);
    this.rebuildArpSequence();
  }

  private rebuildArpSequence() {
    const sorted = Array.from(this.arpHeldNotes).sort((a, b) => a - b);
    
    if (sorted.length === 0) {
      this.arpActiveNotes = [];
      return;
    }

    const mode = this.params.arpMode;
    if (mode === 'OFF') {
      this.arpActiveNotes = [];
      return;
    }

    if (mode === 'UP') {
      this.arpActiveNotes = [...sorted];
    } else if (mode === 'DN') {
      this.arpActiveNotes = [...sorted].reverse();
    } else if (mode === 'U/D') {
      // Up Down (C D E F E D C)
      if (sorted.length <= 1) {
        this.arpActiveNotes = [...sorted];
      } else {
        const reversePart = [...sorted].reverse().slice(1, -1);
        this.arpActiveNotes = [...sorted, ...reversePart];
      }
    } else if (mode === 'RND') {
      // Handled during scheduling ticks by generating random picks
      this.arpActiveNotes = [...sorted]; 
    } else if (mode === 'CHD') {
      // Play all held note cluster concurrently
      this.arpActiveNotes = [[...sorted] as any]; // we will treat array as chord
    }
  }

  public startArpeggiator() {
    if (this.schedulerTimerId) return;
    
    this.ensureStarted().then((ctx) => {
      this.nextNoteTime = ctx.currentTime;
      this.currentArpIndex = 0;
      
      const scheduleTick = () => {
        // High-precision scheduling lookahead loop
        // schedules note triggers for any steps landing inside next 100ms
        const lookahead = 0.100;
        const interval = 25; // ms
        
        while (this.nextNoteTime < ctx.currentTime + lookahead) {
          this.scheduleNextArpStep(this.nextNoteTime);
          this.advanceArpStep();
        }
        
        this.schedulerTimerId = setTimeout(scheduleTick, interval);
      };

      scheduleTick();
    });
  }

  public stopArpeggiator() {
    if (this.schedulerTimerId) {
      clearTimeout(this.schedulerTimerId);
      this.schedulerTimerId = null;
    }
    this.releaseAllNotes();
  }

  private advanceArpStep() {
    const bpm = this.params.arpBpm > 0 ? this.params.arpBpm : this.params.bpm;
    const noteLength = 60.0 / bpm / 2; // Default to eighth notes (2 triggers per beat)
    
    this.nextNoteTime += noteLength;

    if (this.arpActiveNotes.length > 0) {
      this.currentArpIndex = (this.currentArpIndex + 1) % this.arpActiveNotes.length;
    } else {
      this.currentArpIndex = 0;
    }
  }

  private scheduleNextArpStep(time: number) {
    if (this.arpActiveNotes.length === 0 || this.params.arpMode === 'OFF') return;

    const bpm = this.params.arpBpm > 0 ? this.params.arpBpm : this.params.bpm;
    const stepDuration = (60.0 / bpm / 2) * this.params.arpGate; // apply Gate length factor

    const mode = this.params.arpMode;

    if (mode === 'CHD') {
      // Play chord trigger
      const chordNotes = this.arpActiveNotes[0] as unknown as number[];
      if (Array.isArray(chordNotes)) {
        chordNotes.forEach((midi) => {
          this.noteOn(midi, 0.7, time);
          this.noteOff(midi, time + stepDuration);
        });
      }
    } else if (mode === 'RND') {
      // Pick random held note
      const randomMidi = this.arpActiveNotes[Math.floor(Math.random() * this.arpActiveNotes.length)];
      if (randomMidi) {
        this.noteOn(randomMidi, 0.8, time);
        this.noteOff(randomMidi, time + stepDuration);
      }
    } else {
      // UP, DN, U/D linear sequencing
      const midi = this.arpActiveNotes[this.currentArpIndex] as unknown as number;
      if (midi) {
        this.noteOn(midi, 0.8, time);
        this.noteOff(midi, time + stepDuration);
      }
    }
  }

  // ================= PHRASE SEQUENCER (Song Form Engine) =================
  public triggerPhraseLoop(enable: boolean) {
    if (!enable) {
      this.isPhrasePlaying = false;
      if (this.phraseTimerId) {
        clearTimeout(this.phraseTimerId);
        this.phraseTimerId = null;
      }
      this.releaseAllNotes();
      return;
    }

    this.ensureStarted().then(() => {
      this.isPhrasePlaying = true;
      this.currentPhraseStep = 0;
      this.generateNewPhraseMelody();
      this.runPhraseScheduler();
    });
  }

  // Generates randomized thematic melodies constrained under scale-quantization
  private generateNewPhraseMelody() {
    const root = this.params.keyRoot + 48; // Shift to keyboard middle-octave register
    const mode = this.params.scaleMode;
    
    // Degrees mappings
    let degrees = [0, 2, 4, 7, 9, 12]; // Default to major melodic cluster
    if (mode === 'fibonacci') {
      degrees = [0, 1, 2, 3, 5, 8, 10, 12, 13];
    } else if (mode === 'minor' || mode === 'pentatonic_minor') {
      degrees = [0, 3, 5, 7, 10, 12];
    } else if (mode === 'chromatic') {
      degrees = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    }

    // Generate step notes
    const stepCount = 8; // default 8 note bars phrase
    this.phraseMidiSeq = Array.from({ length: stepCount }, () => {
      // Fibonacci thematic melody: focus note weightings on golden divisions
      const rndDegree = degrees[Math.floor(Math.random() * degrees.length)];
      return root + rndDegree;
    });
  }

  private runPhraseScheduler() {
    if (!this.isPhrasePlaying) return;

    this.ensureStarted().then((ctx) => {
      const bpm = this.params.bpm;
      // Fibonacci time quantization rhythmic lengths:
      // Half node (2.0s at 60BPM), quarter note (1.0s), dotted (1.5s), elements from Fibonacci series!
      // Select randomized step rhythm durations from golden ratios
      const rhythmRatios = [0.25, 0.5, 0.5, 1.0, 1.5, 2.0]; // beats duration offsets
      const randomBeatWidth = rhythmRatios[Math.floor(Math.random() * rhythmRatios.length)];
      
      const secondsPerBeat = 60.0 / bpm;
      const stepDurationInSeconds = secondsPerBeat * randomBeatWidth;
      const attackReleaseGate = this.params.gateMode === 'hard_gate' ? 0.6 : 0.95;
      const notePlayTime = stepDurationInSeconds * attackReleaseGate;

      const currentMidi = this.phraseMidiSeq[this.currentPhraseStep % this.phraseMidiSeq.length];
      const now = ctx.currentTime;

      // Check if Silence Interval should kick in (based on probability)
      const silenceChance = Math.random() < 0.15;
      
      if (!silenceChance && currentMidi) {
        this.noteOn(currentMidi, 0.85, now);
        this.noteOff(currentMidi, now + notePlayTime);
      }

      this.currentPhraseStep += 1;

      // Section Fade-In/Out logic triggers new dynamic themes and phrases when section limits complete
      const sectionBeatsLimit = this.params.sectionLength * 4;
      if (this.currentPhraseStep >= sectionBeatsLimit) {
        // End of phrase section - transition!
        this.currentPhraseStep = 0;
        this.generateNewPhraseMelody();
        
        // Add dynamic silence spacing interval between phrases
        const spacingTimeMs = (stepDurationInSeconds + this.params.silenceInterval) * 1000;
        this.phraseTimerId = setTimeout(() => this.runPhraseScheduler(), spacingTimeMs);
        return;
      }

      const nextTickMs = stepDurationInSeconds * 1000;
      this.phraseTimerId = setTimeout(() => this.runPhraseScheduler(), nextTickMs);
    });
  }
}
