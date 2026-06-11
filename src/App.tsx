/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useRef } from 'react';
import { FMEngine } from './audio/audioEngine';
import { SynthPreset, ScaleMode, ArpMode, GateMode } from './types';
import Visualizer from './components/Visualizer';
import PlayabilityPanels from './components/PlayabilityPanels';
import SoundEnginePanels from './components/SoundEnginePanels';
import GhostModePanel, { MODULATION_SLIDERS } from './components/GhostModePanel';
import CsoundConsole from './components/CsoundConsole';
import { Play, Square, Shuffle, Save, Trash2, Sliders, Music, HelpCircle, Lock, Unlock, AudioLines } from 'lucide-react';

const LOCAL_STORAGE_KEY = 'FM_EXPLORER_PRESETS';

// default starting presets incorporating Fibonacci relationships
const STARTING_PRESETS: { [key: string]: SynthPreset } = {
  "Golden ratio bell": {
    name: "Golden ratio bell",
    bpm: 89,
    scaleMode: 'fibonacci',
    keyRoot: 5, // F (Key of F)
    octaveShift: 0,
    carrierRatio: 1.618, // ϕ Golden Ratio
    carrierDetune: 0,
    carrierAttack: 0.01,
    carrierDecay: 0.9,
    carrierSustain: 0.25,
    carrierRelease: 1.8,
    lfoRate: 3.5,
    lfoDepth: 18,
    lfoType: 'sine',
    modRatio: 3.0, // Fibonacci ratio
    modAttack: 0.02,
    modDecay: 0.6,
    modSustain: 0.15,
    modRelease: 1.2,
    modIndex: 4.8,
    modPitchAttack: 0.15,
    modPitchRelease: 0.5,
    modPitchDepth: 5,
    masterVolume: 0.8,
    delayTime: 0.38, // Fibonacci 0.382s
    delayMix: 35,
    chorusDepth: 20,
    chorusRate: 1.5,
    panSpeed: 0.4,
    panFibonacciMode: true,
    reverbSize: 0.8,
    reverbDamping: 0.45,
    reverbMix: 45,
    reverbPreDelay: 35,
    arpMode: 'OFF',
    arpBpm: 0,
    arpGate: 0.75,
    maxPolyphony: 8,
    particleScale: 1.3,
    particleSpeed: 1.0,
    colorIntensity: 1.4,
    backgroundOpacity: 0.9,
    trailLength: 0.75,
    visualMode: 'both',
    phraseEnable: false,
    sectionLength: 2,
    fadeInTime: 1.0,
    fadeOutTime: 1.1,
    gateMode: 'normal',
    silenceInterval: 1.0,
    ghostEnable: false,
    ghostMovementMode: 'linear_morph',
    ghostRate: 1.5,
    ghostRateMin: 0.5,
    ghostRateMax: 2.5,
    ghostEnabledSliders: {
      'modIndex': true,
      'carrierDetune': true,
      'delayTime': true,
      'lfoRate': true,
      'particleSpeed': true,
      'reverbMix': true
    }
  },
  "Nautilus Organ": {
    name: "Nautilus Organ",
    bpm: 89,
    scaleMode: 'fibonacci',
    keyRoot: 5, // F Root C4 base
    octaveShift: -1,
    carrierRatio: 1.0,
    carrierDetune: 5,
    carrierAttack: 0.2,
    carrierDecay: 1.2,
    carrierSustain: 0.8,
    carrierRelease: 1.2,
    lfoRate: 1.5,
    lfoDepth: 8,
    lfoType: 'sine',
    modRatio: 5.0, // Fibonacci ratio
    modAttack: 0.3,
    modDecay: 1.0,
    modSustain: 0.6,
    modRelease: 1.4,
    modIndex: 2.5,
    modPitchAttack: 0.4,
    modPitchRelease: 0.8,
    modPitchDepth: -2,
    masterVolume: 0.8,
    delayTime: 0.25,
    delayMix: 15,
    chorusDepth: 45,
    chorusRate: 0.8,
    panSpeed: 0.1,
    panFibonacciMode: false,
    reverbSize: 0.85,
    reverbDamping: 0.3,
    reverbMix: 50,
    reverbPreDelay: 50,
    arpMode: 'OFF',
    arpBpm: 0,
    arpGate: 0.8,
    maxPolyphony: 8,
    particleScale: 1.0,
    particleSpeed: 0.4,
    colorIntensity: 0.8,
    backgroundOpacity: 0.95,
    trailLength: 0.85,
    visualMode: '3d_spectrogram',
    phraseEnable: false,
    sectionLength: 3,
    fadeInTime: 1.0,
    fadeOutTime: 1.0,
    gateMode: 'hold',
    silenceInterval: 1.0,
    ghostEnable: false,
    ghostMovementMode: 'linear_morph',
    ghostRate: 0.8,
    ghostRateMin: 0.3,
    ghostRateMax: 1.5,
    ghostEnabledSliders: {
      'modIndex': true,
      'reverbMix': true,
      'chorusDepth': true
    }
  },
  "Phyllotaxis Keys": {
    name: "Phyllotaxis Keys",
    bpm: 89,
    scaleMode: 'fibonacci',
    keyRoot: 5,
    octaveShift: 1,
    carrierRatio: 2.0,
    carrierDetune: -10,
    carrierAttack: 0.001,
    carrierDecay: 0.2,
    carrierSustain: 0.0,
    carrierRelease: 0.15,
    lfoRate: 6.0,
    lfoDepth: 5,
    lfoType: 'sine',
    modRatio: 8.0, // Fibonacci ratio
    modAttack: 0.001,
    modDecay: 0.15,
    modSustain: 0.0,
    modRelease: 0.1,
    modIndex: 11.5,
    modPitchAttack: 0.01,
    modPitchRelease: 0.2,
    modPitchDepth: 12,
    masterVolume: 0.85,
    delayTime: 0.15, // Fibonacci spatial offset delay
    delayMix: 40,
    chorusDepth: 15,
    chorusRate: 2.0,
    panSpeed: 1.2,
    panFibonacciMode: true,
    reverbSize: 0.45,
    reverbDamping: 0.6,
    reverbMix: 25,
    reverbPreDelay: 10,
    arpMode: 'UP',
    arpBpm: 120,
    arpGate: 0.55,
    maxPolyphony: 3,
    particleScale: 0.8,
    particleSpeed: 1.8,
    colorIntensity: 2.0,
    backgroundOpacity: 0.85,
    trailLength: 0.5,
    visualMode: 'spiral',
    phraseEnable: false,
    sectionLength: 2,
    fadeInTime: 0.5,
    fadeOutTime: 0.5,
    gateMode: 'hard_gate',
    silenceInterval: 0.5,
    ghostEnable: false,
    ghostMovementMode: 'random_jump',
    ghostRate: 2.2,
    ghostRateMin: 1.0,
    ghostRateMax: 3.5,
    ghostEnabledSliders: {
      'modIndex': true,
      'delayMix': true,
      'arpGate': true,
      'panSpeed': true
    }
  },
  "Spiral Drone": {
    name: "Spiral Drone",
    bpm: 60,
    scaleMode: 'fibonacci',
    keyRoot: 10, // Bb foundation
    octaveShift: -2,
    carrierRatio: 0.25,
    carrierDetune: 15,
    carrierAttack: 1.5,
    carrierDecay: 2.5,
    carrierSustain: 0.9,
    carrierRelease: 3.5,
    lfoRate: 0.2,
    lfoDepth: 45,
    lfoType: 'sine',
    modRatio: 13.0, // Large Fibonacci interval
    modAttack: 2.0,
    modDecay: 3.0,
    modSustain: 0.85,
    modRelease: 2.5,
    modIndex: 1.8,
    modPitchAttack: 1.2,
    modPitchRelease: 2.0,
    modPitchDepth: -5,
    masterVolume: 0.75,
    delayTime: 0.8,
    delayMix: 45,
    chorusDepth: 65,
    chorusRate: 0.5,
    panSpeed: 0.05,
    panFibonacciMode: true,
    reverbSize: 0.95,
    reverbDamping: 0.2,
    reverbMix: 65,
    reverbPreDelay: 120,
    arpMode: 'OFF',
    arpBpm: 0,
    arpGate: 1.0,
    maxPolyphony: 6,
    particleScale: 1.5,
    particleSpeed: 0.2,
    colorIntensity: 1.2,
    backgroundOpacity: 0.95,
    trailLength: 0.92,
    visualMode: 'both',
    phraseEnable: false,
    sectionLength: 4,
    fadeInTime: 2.0,
    fadeOutTime: 2.0,
    gateMode: 'normal',
    silenceInterval: 2.0,
    ghostEnable: false,
    ghostMovementMode: 'linear_morph',
    ghostRate: 0.3,
    ghostRateMin: 0.1,
    ghostRateMax: 1.0,
    ghostEnabledSliders: {
      'modIndex': true,
      'lfoRate': true,
      'lfoDepth': true,
      'reverbSize': true
    }
  },
  "Fibonacci Brass": {
    name: "Fibonacci Brass",
    bpm: 110,
    scaleMode: 'fibonacci',
    keyRoot: 5,
    octaveShift: 0,
    carrierRatio: 1.0,
    carrierDetune: 0,
    carrierAttack: 0.05,
    carrierDecay: 0.4,
    carrierSustain: 0.5,
    carrierRelease: 0.4,
    lfoRate: 4.5,
    lfoDepth: 8,
    lfoType: 'sine',
    modRatio: 2.0,
    modAttack: 0.05,
    modDecay: 0.3,
    modSustain: 0.1,
    modRelease: 0.3,
    modIndex: 6.5,
    modPitchAttack: 0.08,
    modPitchRelease: 0.3,
    modPitchDepth: 5,
    masterVolume: 0.8,
    delayTime: 0.25,
    delayMix: 20,
    chorusDepth: 10,
    chorusRate: 1.0,
    panSpeed: 0.2,
    panFibonacciMode: false,
    reverbSize: 0.5,
    reverbDamping: 0.5,
    reverbMix: 30,
    reverbPreDelay: 20,
    arpMode: 'OFF',
    arpBpm: 0,
    arpGate: 0.75,
    maxPolyphony: 8,
    particleScale: 1.1,
    particleSpeed: 0.8,
    colorIntensity: 1.1,
    backgroundOpacity: 0.9,
    trailLength: 0.65,
    visualMode: 'both',
    phraseEnable: false,
    sectionLength: 2,
    fadeInTime: 1.0,
    fadeOutTime: 1.0,
    gateMode: 'normal',
    silenceInterval: 1.0,
    ghostEnable: false,
    ghostMovementMode: 'linear_morph',
    ghostRate: 1.0,
    ghostRateMin: 0.5,
    ghostRateMax: 2.0,
    ghostEnabledSliders: {
      'modIndex': true,
      'carrierDetune': true,
      'chorusRate': true
    }
  }
};

// Singleton engine instance creation
const audioEngine = new FMEngine();

export default function App() {
  const [presets, setPresets] = useState<{ [key: string]: SynthPreset }>(STARTING_PRESETS);
  const [selectedPresetName, setSelectedPresetName] = useState<string>("Golden ratio bell");
  const [params, setParams] = useState<SynthPreset>(STARTING_PRESETS["Golden ratio bell"]);
  const [customPresetName, setCustomPresetName] = useState<string>("");
  
  // Track active keys to highlight on keyboard roll
  const [activeNotes, setActiveNotes] = useState<{ [midi: number]: { name: string; freq: number } }>({});
  const [isAudioRunning, setIsAudioRunning] = useState<boolean>(false);
  const [showDocumentation, setShowDocumentation] = useState<boolean>(false);

  // Preset Randomization isolation states checkboxes
  const [isolateBpm, setIsolateBpm] = useState<boolean>(true);
  const [isolateSynthWaves, setIsolateSynthWaves] = useState<boolean>(false);
  const [isolateEffects, setIsolateEffects] = useState<boolean>(false);
  const [isolateArp, setIsolateArp] = useState<boolean>(false);
  const [isolateVisuals, setIsolateVisuals] = useState<boolean>(true);

  // Synchronize audio engine feedback with state playing maps
  useEffect(() => {
    audioEngine.init(params);
    audioEngine.setOnNotePlay(({ midi, active, freq, name }) => {
      setActiveNotes((prev) => {
        const next = { ...prev };
        if (active) {
          next[midi] = { freq, name };
        } else {
          delete next[midi];
        }
        return next;
      });
    });

    // Check localStorage presets
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setPresets({ ...STARTING_PRESETS, ...parsed });
      } catch (e) {
        console.warn("Could not load custom presets from localStorage", e);
      }
    }
  }, []);

  // Update FMEngine variables on state modifications
  const updateParams = (newParams: Partial<SynthPreset>) => {
    setParams((prev) => {
      const next = { ...prev, ...newParams };
      audioEngine.updateParams(next);
      return next;
    });
  };

  // Launch Master audio context
  const handleStartAudio = async () => {
    await audioEngine.ensureStarted();
    setIsAudioRunning(true);
  };

  const handleStopAudio = () => {
    audioEngine.releaseAllNotes();
    audioEngine.stopArpeggiator();
    audioEngine.triggerPhraseLoop(false);
    updateParams({ phraseEnable: false, arpMode: 'OFF' });
    setIsAudioRunning(false);
  };

  // LOAD PRESET
  const handleLoadPreset = (name: string) => {
    const target = presets[name];
    if (!target) return;
    
    // Release active keys first to prevent sticking
    audioEngine.releaseAllNotes();

    setSelectedPresetName(name);
    setParams(target);
    audioEngine.updateParams(target);

    // Sync loops/sequencer toggles
    if (params.arpMode !== 'OFF' && target.arpMode === 'OFF') {
      audioEngine.stopArpeggiator();
    } else if (target.arpMode !== 'OFF') {
      audioEngine.startArpeggiator();
    }
    audioEngine.triggerPhraseLoop(target.phraseEnable);
  };

  // SAVE PRESET
  const handleSavePreset = () => {
    const name = customPresetName.trim() || `My FM patch ${Object.keys(presets).length + 1}`;
    const nextPreset: SynthPreset = {
      ...params,
      name,
      isCustom: true
    };

    const nextPresets = { ...presets, [name]: nextPreset };
    setPresets(nextPresets);
    setSelectedPresetName(name);
    setCustomPresetName("");

    // Persist custom presets
    const customs: { [key: string]: SynthPreset } = {};
    Object.keys(nextPresets).forEach((k) => {
      const p = nextPresets[k];
      if (p && p.isCustom) customs[k] = p;
    });
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(customs));
  };

  // DELETE PRESET
  const handleDeletePreset = (name: string) => {
    if (!presets[name]?.isCustom) return; // Prevent deleting starting banks

    const nextPresets = { ...presets };
    delete nextPresets[name];
    setPresets(nextPresets);

    // Pick a starting preset to load instead
    const defaultKeys = Object.keys(STARTING_PRESETS);
    handleLoadPreset(defaultKeys[0]);

    // Persist custom list
    const customs: { [key: string]: SynthPreset } = {};
    Object.keys(nextPresets).forEach((k) => {
      const p = nextPresets[k];
      if (p && p.isCustom) customs[k] = p;
    });
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(customs));
  };

  // RANDOM PRESET with customizable isolation filters checks
  const handleRandomizePreset = () => {
    const randomRange = (min: number, max: number) => {
      return min + Math.random() * (max - min);
    };

    const next: Partial<SynthPreset> = {};

    MODULATION_SLIDERS.forEach((slider) => {
      const key = slider.key;

      // Determine filters checks
      if (key === 'bpm' && isolateBpm) return;
      
      const isVisualParam = ['particleScale', 'particleSpeed', 'colorIntensity', 'trailLength'].includes(key as string);
      if (isVisualParam && isolateVisuals) return;

      const isFxParam = ['delayTime', 'delayMix', 'chorusRate', 'chorusDepth', 'reverbSize', 'reverbDamping', 'reverbMix', 'reverbPreDelay', 'panSpeed'].includes(key as string);
      if (isFxParam && isolateEffects) return;

      const isArpParam = ['arpBpm', 'arpGate'].includes(key as string);
      if (isArpParam && isolateArp) return;

      const isSynthCore = !isVisualParam && !isFxParam && !isArpParam && key !== 'bpm';
      if (isSynthCore && isolateSynthWaves) return;

      // Generate random value
      const val = randomRange(slider.min, slider.max);
      // Format decimals cleanly
      if (key === 'modPitchDepth' || key === 'carrierDetune' || key === 'reverbPreDelay' || key === 'arpBpm') {
        (next as any)[key] = Math.round(val);
      } else {
        (next as any)[key] = parseFloat(val.toFixed(3));
      }
    });

    // Randomize Operator ratios sometimes to unlock pure harmonic combinations
    if (!isolateSynthWaves) {
      const choiceRatios = [0.25, 0.5, 0.75, 1.0, 1.33, 1.5, 1.618, 2.0, 3.0, 5.0, 8.0, 13.0];
      next.carrierRatio = choiceRatios[Math.floor(Math.random() * choiceRatios.length)];
      next.modRatio = choiceRatios[Math.floor(Math.random() * choiceRatios.length)];
    }

    updateParams({
      ...next,
      name: "[Randomized Patch]"
    });
  };

  // ================= AUTOMATED GHOST PERFORMER CLOCK INTERVAL LOOP =================
  useEffect(() => {
    let intervalId: any = null;

    if (params.ghostEnable) {
      const drift = () => {
        // Find permitted keys checked
        const keys = Object.entries(params.ghostEnabledSliders)
          .filter(([_, enabled]) => enabled)
          .map(([k]) => k);

        if (keys.length === 0) return;

        // Choose random slider parameter
        const targetKey = keys[Math.floor(Math.random() * keys.length)] as keyof SynthPreset;
        const meta = MODULATION_SLIDERS.find((s) => s.key === targetKey);
        if (!meta) return;

        const currentVal = params[targetKey] as number;
        const range = meta.max - meta.min;

        let nextVal = currentVal;
        if (params.ghostMovementMode === 'random_jump') {
          // snap immediately to a legal random value
          nextVal = meta.min + Math.random() * range;
        } else {
          // progressive linear walk step: shift slightly towards +/- 10% of total dial scope
          const stepSize = range * 0.08;
          const shift = (Math.random() - 0.5) * stepSize;
          nextVal = currentVal + shift;
        }

        // bound value constraints
        nextVal = Math.max(meta.min, Math.min(meta.max, nextVal));

        // Format values
        if (targetKey === 'modPitchDepth' || targetKey === 'carrierDetune' || targetKey === 'reverbPreDelay' || targetKey === 'arpBpm') {
          nextVal = Math.round(nextVal);
        } else {
          nextVal = parseFloat(nextVal.toFixed(3));
        }

        updateParams({ [targetKey]: nextVal });
      };

      // Interval speed calculated as Moves / Seconds
      const intervalMs = (1 / params.ghostRate) * 1000;
      intervalId = setInterval(drift, intervalMs);
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [params.ghostEnable, params.ghostRate, params.ghostMovementMode, params.ghostEnabledSliders, params]);

  return (
    <div className="min-h-screen bg-[#050505] text-[#E5B13A] flex flex-col justify-between font-mono selection:bg-[#E5B13A] selection:text-[#050505] h-screen overflow-y-auto antialiased">
      
      {/* ================= HEADER BRANDING BAR ================= */}
      <header className="gold-border gold-bg px-6 py-3.5 sticky top-0 z-50 flex flex-col md:flex-row md:items-center justify-between gap-4 backdrop-blur-md rounded-sm mx-4 mt-4">
        
        <div className="flex items-center gap-3">
          <div className="p-2 gold-bg gold-border rounded-sm select-none font-bold text-[#E5B13A] tracking-wider text-sm">
            DR_C
          </div>
          <div>
            <h1 className="font-mono text-base font-bold text-[#E5B13A] tracking-tighter flex items-center gap-2">
              DR. C - FM EXPLORER <span className="text-[10px] bg-[#E5B13A] text-black font-bold px-1.5 py-0.5 rounded-sm tracking-widest">[FIBONACCI v2.0]</span>
            </h1>
            <p className="text-[9px] font-mono text-[#E5B13A]/70 uppercase tracking-widest mt-0.5">Mathematical Computer Music Design System</p>
          </div>
        </div>

        {/* Global start, stop controls */}
        <div className="flex items-center gap-4 flex-wrap">
          {/* Audio engine switch status */}
          <div className="flex gap-2">
            {!isAudioRunning ? (
              <button
                onClick={handleStartAudio}
                className="px-4 py-1.5 border border-[#E5B13A] bg-[#E5B13A] text-black text-xs font-bold rounded-sm tracking-widest hover:bg-[#cma930] hover:scale-[1.01] transition-all flex items-center gap-1.5 shadow-[0_0_8px_rgba(229,177,58,0.2)]"
              >
                <Play className="w-3 h-3 fill-black text-black" /> START
              </button>
            ) : (
              <button
                onClick={handleStopAudio}
                className="px-4 py-1.5 border border-[#E5B13A] text-black bg-[#E5B13A] text-xs font-bold rounded-sm tracking-widest hover:bg-transparent hover:text-[#E5B13A] transition-all flex items-center gap-1.5"
              >
                <Square className="w-3 h-3 fill-current text-current" /> STOP
              </button>
            )}
            <button
              onClick={handleRandomizePreset}
              className="px-4 py-1.5 border border-[#E5B13A] text-[#E5B13A] bg-transparent text-xs font-bold rounded-sm hover:bg-[#E5B13A]/10 active:scale-[0.98] transition-all italic opacity-90"
              title="Quick Random Preset"
            >
              RND PRESET
            </button>
          </div>

          {/* Master BPM scale */}
          <div className="gold-border gold-bg px-3 py-1 rounded-sm flex items-center gap-3">
            <span className="font-mono text-[8px] text-[#E5B13A]/70 tracking-widest leading-none">MASTER<br/>BPM</span>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min="40"
                max="240"
                step="1"
                id="input_bpm"
                value={params.bpm}
                onChange={(e) => updateParams({ bpm: parseInt(e.target.value) })}
                className="w-20 accent-[#E5B13A] h-1"
              />
              <span className="font-mono text-xs font-bold text-[#E5B13A] w-10 text-right">{params.bpm}</span>
            </div>
          </div>

          {/* Help panel toggler */}
          <button
            onClick={() => setShowDocumentation(!showDocumentation)}
            className="p-1 px-2.5 rounded-sm gold-border gold-bg text-[#E5B13A]/70 hover:text-[#E5B13A] hover:bg-[#E5B13A]/15 transition-all text-xs font-bold"
            title="System Documentation"
          >
            INFO
          </button>
        </div>

      </header>

      {/* ================= MAIN INTERFACE COMPOSITION GRID ================= */}
      <main className="max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6 flex-1">
        
        {/* DOCUMENTATION PANEL */}
        {showDocumentation && (
          <div className="gold-border gold-bg rounded-sm p-5 font-mono text-xs text-[#E5B13A] relative space-y-4 shadow-xl z-25 leading-relaxed">
            <button
              onClick={() => setShowDocumentation(false)}
              className="absolute top-3 right-4 text-xs font-bold text-[#E5B13A]/50 hover:text-[#E5B13A]"
            >
              [CLOSE]
            </button>
            <h3 className="font-bold text-sm tracking-wider border-b border-[#E5B13A]/20 pb-2">
              SYSTEM_DOCUMENTATION_AND_DSP_PHILOSOPHY
            </h3>
            <p>
              <strong>The Fibonacci Tuning constraints Mode:</strong> Traditional synthesizers map strictly to regular 12-Tone Equal Temperament (12-TET). In DR. C's Fibonacci Mode, valid note trigger combinations are dynamically locked to pitches whose semitone distances modulo-12 belong to the Fibonacci sequence: <code className="text-white">[0, 1, 2, 3, 5, 8, 10]</code>. This maps directly to key intervals (Root, Minor Second, Major Second, Minor Third, Perfect Fourth, Minor Sixth, Minor Seventh), unlocking a unique, haunting mathematical harmonic micro-spectrum.
            </p>
            <p>
              <strong>2-Operator Frequency Modulation (FM):</strong> Operator 1 (the Carrier) generates the fundamental auditory speaker wave. Operator 2 (the Modulator) oscillates at ratios tied to Op 1, mapping directly to Op 1's pitch node. The <strong>Index of Modulation</strong> regulates overall spectrum brightness. Changing modulator frequencies or envelopes produces shifting sidebands (timbre textures, metal clangs, bells, digital growls).
            </p>
            <p>
              <strong>Ghost Chaos Performer:</strong> Automated chaos. Over time, the performance engine randomly walks sliders allowed inside the <strong>Parameter Isolation filter grid</strong>. Disabling/enabling slider indexes filters out which parameters randomizes, permitting complex living modular performances that keep certain sounds locked while others evolve dynamically.
            </p>
          </div>
        )}

        {/* PRESET BANK & RANDOMIZER MANAGEMENT PANEL */}
        <div className="gold-border rounded-sm p-4 text-[#E5B13A]">
          <div className="flex flex-col md:flex-row md:items-center justify-between pb-3 border-b border-[#E5B13A]/25 mb-4 gap-4">
            <div className="flex items-center gap-2">
              <AudioLines className="w-5 h-5 text-[#E5B13A]" />
              <h2 className="font-mono text-xs font-bold uppercase tracking-widest">00. PRESET BANK SYSTEM</h2>
            </div>

            {/* Quick checkbox lock array to prevent preset randomization overwrites */}
            <div className="flex flex-wrap items-center gap-3 bg-[#050505] p-2 rounded-sm border border-[#E5B13A]/20">
              <span className="font-mono text-[8px] text-[#E5B13A]/70 uppercase tracking-widest">[LOCK PRESETS]:</span>
              
              <label className="flex items-center gap-1 cursor-pointer font-mono text-[8.5px] text-[#E5B13A]/60 select-none hover:text-[#E5B13A]">
                <input
                  type="checkbox"
                  checked={isolateBpm}
                  onChange={(e) => setIsolateBpm(e.target.checked)}
                  className="rounded-sm text-[#E5B13A] bg-[#050505] border-[#E5B13A]/30 focus:ring-0 accent-[#E5B13A]"
                />
                <span>BPM</span>
              </label>

              <label className="flex items-center gap-1 cursor-pointer font-mono text-[8.5px] text-[#E5B13A]/60 select-none hover:text-[#E5B13A]">
                <input
                  type="checkbox"
                  checked={isolateSynthWaves}
                  onChange={(e) => setIsolateSynthWaves(e.target.checked)}
                  className="rounded-sm text-[#E5B13A] bg-[#050505] border-[#E5B13A]/30 focus:ring-0 accent-[#E5B13A]"
                />
                <span>WAVES</span>
              </label>

              <label className="flex items-center gap-1 cursor-pointer font-mono text-[8.5px] text-[#E5B13A]/60 select-none hover:text-[#E5B13A]">
                <input
                  type="checkbox"
                  checked={isolateEffects}
                  onChange={(e) => setIsolateEffects(e.target.checked)}
                  className="rounded-sm text-[#E5B13A] bg-[#050505] border-[#E5B13A]/30 focus:ring-0 accent-[#E5B13A]"
                />
                <span>EFFECTS</span>
              </label>

              <label className="flex items-center gap-1 cursor-pointer font-mono text-[8.5px] text-[#E5B13A]/60 select-none hover:text-[#E5B13A]">
                <input
                  type="checkbox"
                  checked={isolateArp}
                  onChange={(e) => setIsolateArp(e.target.checked)}
                  className="rounded-sm text-[#E5B13A] bg-[#050505] border-[#E5B13A]/30 focus:ring-0 accent-[#E5B13A]"
                />
                <span>ARP</span>
              </label>

              <label className="flex items-center gap-1 cursor-pointer font-mono text-[8.5px] text-[#E5B13A]/60 select-none hover:text-[#E5B13A]">
                <input
                  type="checkbox"
                  checked={isolateVisuals}
                  onChange={(e) => setIsolateVisuals(e.target.checked)}
                  className="rounded-sm text-[#E5B13A] bg-[#050505] border-[#E5B13A]/30 focus:ring-0 accent-[#E5B13A]"
                />
                <span>VISUALS</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            
            {/* Choose Preset selection */}
            <div className="md:col-span-4 bg-[#050505] p-3 rounded-sm border border-[#E5B13A]/20">
              <span className="font-mono text-[8px] text-[#E5B13A]/60 block mb-1 uppercase">Select Active Preset</span>
              <div className="flex gap-2">
                <select
                  value={selectedPresetName}
                  onChange={(e) => handleLoadPreset(e.target.value)}
                  className="flex-1 font-mono text-xs focus:outline-none"
                >
                  {Object.keys(presets).map((name) => (
                    <option key={name} value={name}>
                      {name} {presets[name]?.isCustom ? '[USER]' : ''}
                    </option>
                  ))}
                </select>

                {presets[selectedPresetName]?.isCustom && (
                  <button
                    onClick={() => handleDeletePreset(selectedPresetName)}
                    className="p-1 px-2.5 rounded-sm border border-red-600/40 text-red-500 hover:bg-red-500/10 transition-colors font-bold text-[10px]"
                    title="Delete User Preset"
                  >
                    DEL
                  </button>
                )}
              </div>
            </div>

            {/* Custom preset save */}
            <div className="md:col-span-5 bg-[#050505] p-3 rounded-sm border border-[#E5B13A]/20">
              <span className="font-mono text-[8px] text-[#E5B13A]/60 block mb-1 uppercase">Save Current Patch</span>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Insert custom name..."
                  value={customPresetName}
                  onChange={(e) => setCustomPresetName(e.target.value)}
                  className="flex-1 font-mono text-xs placeholder-[#E5B13A]/45 hover:border-[#E5B13A]/60 transition-colors"
                />
                <button
                  onClick={handleSavePreset}
                  className="px-4 py-1 border border-[#E5B13A] bg-[#E5B13A] text-black text-xs font-bold rounded-sm tracking-widest hover:bg-transparent hover:text-[#E5B13A] transition-all"
                >
                  SAVE
                </button>
              </div>
            </div>

            {/* Roll Dice parameters randomizer */}
            <div className="md:col-span-3 flex items-end">
              <button
                onClick={handleRandomizePreset}
                className="w-full h-9 flex items-center justify-center gap-1.5 font-mono text-xs font-bold border border-[#E5B13A] text-[#E5B13A] bg-transparent hover:bg-[#E5B13A]/10 rounded-sm transition-all active:scale-[0.98] uppercase tracking-widest"
                title="Randomizes with locked isolations"
              >
                <Shuffle className="w-3.5 h-3.5" />
                RANDOMIZE
              </button>
            </div>

          </div>
        </div>

        {/* VISUALIZER DUAL LAYER CANVAS */}
        <Visualizer engine={audioEngine} params={params} />

        {/* PIANO KEYBOARD & SCALE QUANTIZATION PANELS */}
        <PlayabilityPanels
          engine={audioEngine}
          params={params}
          updateParams={updateParams}
          activeNotes={activeNotes}
        />

        {/* OPERATORS AND MASTER FX DSP STRIPS */}
        <SoundEnginePanels
          engine={audioEngine}
          params={params}
          updateParams={updateParams}
        />

        {/* CSOUND LIVE ORCHESTRA COMPILER PANEL */}
        <CsoundConsole engine={audioEngine} />

        {/* AUTOMATED GHOST CHAOS ENGINEERING PANEL */}
        <GhostModePanel
          params={params}
          updateParams={updateParams}
        />

      </main>

      {/* ================= FOOTER META DATA BRANDINGS ================= */}
      <footer className="gold-border gold-bg px-4 py-3 text-center rounded-sm mx-4 mb-4 flex flex-col md:flex-row justify-between items-center text-[9px] text-[#E5B13A]/50 tracking-wider">
        <span>CPU: 12% | VOICE_MODE: POLY | BUFFER: 1024 | R_GROWTH: {Math.exp(0.30634 * (Math.PI * 1.5)).toFixed(4)}</span>
        <span className="italic uppercase mt-1 md:mt-0 font-bold select-none">[Created by Dr. C for Experimental Harmonic Research]</span>
      </footer>

    </div>
  );
}
