/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useRef } from 'react';
import { FMEngine } from '../audio/audioEngine';
import { SynthPreset, ScaleMode, ArpMode, GateMode } from '../types';
import { Music, Shuffle, Play, Square, Eye, EyeOff, Radio, Percent, Disc } from 'lucide-react';

interface PlayabilityPanelsProps {
  engine: FMEngine;
  params: SynthPreset;
  updateParams: (newParams: Partial<SynthPreset>) => void;
  activeNotes: { [midi: number]: { name: string; freq: number } };
}

// Map MIDI note numbers to human-readable names for UI keyboard
const OCTAVE_OFFSET = 60; // middle C (C4)
const pianoKeys = [
  { note: 'C', isBlack: false, semitone: 0 },
  { note: 'C#', isBlack: true, semitone: 1 },
  { note: 'D', isBlack: false, semitone: 2 },
  { note: 'D#', isBlack: true, semitone: 3 },
  { note: 'E', isBlack: false, semitone: 4 },
  { note: 'F', isBlack: false, semitone: 5 },
  { note: 'F#', isBlack: true, semitone: 6 },
  { note: 'G', isBlack: false, semitone: 7 },
  { note: 'G#', isBlack: true, semitone: 8 },
  { note: 'A', isBlack: false, semitone: 9 },
  { note: 'A#', isBlack: true, semitone: 10 },
  { note: 'B', isBlack: false, semitone: 11 },
  
  { note: 'C', isBlack: false, semitone: 12 },
  { note: 'C#', isBlack: true, semitone: 13 },
  { note: 'D', isBlack: false, semitone: 14 },
  { note: 'D#', isBlack: true, semitone: 15 },
  { note: 'E', isBlack: false, semitone: 16 },
  { note: 'F', isBlack: false, semitone: 17 },
  { note: 'F#', isBlack: true, semitone: 18 },
  { note: 'G', isBlack: false, semitone: 19 },
  { note: 'G#', isBlack: true, semitone: 20 },
  { note: 'A', isBlack: false, semitone: 21 },
  { note: 'A#', isBlack: true, semitone: 22 },
  { note: 'B', isBlack: false, semitone: 23 },
  { note: 'C', isBlack: false, semitone: 24 }
];

// ASCII keyboard map coordinates
const ASCII_KEY_MAP: { [key: string]: number } = {
  'a': 0,  // C4
  'w': 1,  // C#4
  's': 2,  // D4
  'e': 3,  // D#4
  'd': 4,  // E4
  'f': 5,  // F4
  't': 6,  // F#4
  'g': 7,  // G4
  'y': 8,  // G#4
  'h': 9,  // A4
  'u': 10, // A#4
  'j': 11, // B4
  'k': 12, // C5
  'o': 13, // C#5
  'l': 14, // D5
  'p': 15, // D#5
  ';': 16, // E5
  "'": 17, // F5
};

export default function PlayabilityPanels({ engine, params, updateParams, activeNotes }: PlayabilityPanelsProps) {
  const [showPlayability, setShowPlayability] = useState<boolean>(true);
  const [lastTriggeredMidi, setLastTriggeredMidi] = useState<number | null>(null);
  const [velocity, setVelocity] = useState<number>(0.85);
  const [isMouseDownOnPiano, setIsMouseDownOnPiano] = useState<boolean>(false);
  
  // Track keys pressed via ASCII keyboard to prevent repeat triggers on keyholding
  const pressedKeysRef = useRef<Set<string>>(new Set());

  // Set up listeners for ASCII keyboard triggers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      
      // Stop keyboard triggering if focus is in an input field (to allow typing preset names!)
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'SELECT') {
        return;
      }

      const key = e.key.toLowerCase();
      if (ASCII_KEY_MAP[key] !== undefined) {
        e.preventDefault();
        pressedKeysRef.current.add(key);
        const semitoneOffset = ASCII_KEY_MAP[key]!;
        const rawMidi = OCTAVE_OFFSET + semitoneOffset;
        triggerNoteOn(rawMidi);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (ASCII_KEY_MAP[key] !== undefined) {
        pressedKeysRef.current.delete(key);
        const semitoneOffset = ASCII_KEY_MAP[key]!;
        const rawMidi = OCTAVE_OFFSET + semitoneOffset;
        triggerNoteOff(rawMidi);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [params, velocity]);

  // Hook Scale Constraints helper to force intervals onto chosen tuning
  const getConstrainedMidi = (rawMidi: number): number => {
    const root = params.keyRoot;
    const mode = params.scaleMode;
    
    // Semitones in chosen scales relative to root
    let legalSemitones: number[] = [];
    switch (mode) {
      case 'chromatic':
        return rawMidi; // Chromatism has no barriers
      case 'fibonacci':
        // Fibonacci modulo 12: [0, 1, 2, 3, 5, 8, 10]
        legalSemitones = [0, 1, 2, 3, 5, 8, 10];
        break;
      case 'major':
        legalSemitones = [0, 2, 4, 5, 7, 9, 11];
        break;
      case 'minor':
        legalSemitones = [0, 2, 3, 5, 7, 8, 10];
        break;
      case 'pentatonic_major':
        legalSemitones = [0, 2, 4, 7, 9];
        break;
      case 'pentatonic_minor':
        legalSemitones = [0, 3, 5, 7, 10];
        break;
      default:
        legalSemitones = [0, 2, 4, 5, 7, 9, 11];
    }

    // Determine midi relative to Key root scale semitones
    const scaleBaseMidi = rawMidi - root;
    const octave = Math.floor(scaleBaseMidi / 12);
    const semitone = scaleBaseMidi % 12;

    // Find closest legal semitone in list
    let bestSemitone = legalSemitones[0];
    let minDistance = 100;
    
    legalSemitones.forEach((s) => {
      const dist = Math.abs(semitone - s);
      if (dist < minDistance) {
        minDistance = dist;
        bestSemitone = s;
      }
    });

    return root + (octave * 12) + bestSemitone;
  };

  const triggerNoteOn = async (rawMidi: number) => {
    await engine.ensureStarted();
    const PitchConstrainedMidi = getConstrainedMidi(rawMidi);
    setLastTriggeredMidi(PitchConstrainedMidi);

    if (params.arpMode !== 'OFF') {
      engine.handleArpKeyDown(PitchConstrainedMidi);
    } else {
      engine.noteOn(PitchConstrainedMidi, velocity);
    }
  };

  const triggerNoteOff = (rawMidi: number) => {
    const PitchConstrainedMidi = getConstrainedMidi(rawMidi);
    
    if (params.arpMode !== 'OFF') {
      engine.handleArpKeyUp(PitchConstrainedMidi);
    } else {
      engine.noteOff(PitchConstrainedMidi);
    }
  };

  const toggleArpeggiator = (mode: ArpMode) => {
    updateParams({ arpMode: mode });
    if (mode === 'OFF') {
      engine.stopArpeggiator();
    } else {
      // Start arpeggiator clock tick scheduler
      engine.startArpeggiator();
    }
  };

  const togglePhraseSequencer = () => {
    const nextVal = !params.phraseEnable;
    updateParams({ phraseEnable: nextVal });
    engine.triggerPhraseLoop(nextVal);
  };

  return (
    <div id="playability_section" className="bg-[#050505] gold-border rounded-sm p-4 transition-all">
      {/* Header border section with toggle options */}
      <div className="flex items-center justify-between border-b border-[#E5B13A]/25 pb-3 mb-4">
        <div className="flex items-center gap-2">
          <Music className="w-4 h-4 text-[#E5B13A]" />
          <h2 className="font-mono text-xs font-bold text-[#E5B13A] tracking-widest uppercase">02. TUNING_AND_PERFORMANCE</h2>
        </div>
        <button
          onClick={() => setShowPlayability(!showPlayability)}
          className="font-mono text-[9px] bg-[#050505] px-2 py-0.5 rounded-sm text-[#E5B13A]/70 hover:text-[#E5B13A] transition-colors border border-[#E5B13A]/20"
        >
          {showPlayability ? 'HIDE_PANEL' : 'SHOW_PANEL'}
        </button>
      </div>

      {showPlayability && (
        <div className="space-y-4">
          
          {/* Pitch & Time scale grid controllers */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            
            {/* Scale Constraint Tuning Config box */}
            <div className="bg-[#050505] p-3 rounded-sm border border-[#E5B13A]/20">
              <label className="font-mono text-[9px] text-[#E5B13A]/70 block mb-2 tracking-widest uppercase">
                SCALE_MATRICES
              </label>
              
              <div className="space-y-3">
                {/* Scale mode dropdown */}
                <div>
                  <span className="font-mono text-[8px] text-[#E5B13A]/45 block mb-1 uppercase">TUNING_PRESET</span>
                  <select
                    value={params.scaleMode}
                    onChange={(e) => updateParams({ scaleMode: e.target.value as ScaleMode })}
                    className="w-full font-mono text-xs focus:outline-none"
                  >
                    <option value="fibonacci">FIBONACCI MOD-12 [★]</option>
                    <option value="chromatic">CHROMATIC [12-TET]</option>
                    <option value="major">IONIAN / MAJOR</option>
                    <option value="minor">AEOLIAN / MINOR</option>
                    <option value="pentatonic_major">PENTATONIC MAJOR</option>
                    <option value="pentatonic_minor">PENTATONIC MINOR</option>
                  </select>
                </div>

                {/* Key Root dropdown choice */}
                <div>
                  <span className="font-mono text-[8px] text-[#E5B13A]/45 block mb-1 uppercase">KEY_CENTER_ROOT</span>
                  <select
                    value={params.keyRoot}
                    onChange={(e) => updateParams({ keyRoot: parseInt(e.target.value) })}
                    className="w-full font-mono text-xs focus:outline-none"
                  >
                    {['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].map((k, i) => (
                      <option key={k} value={i}>{k}</option>
                    ))}
                  </select>
                </div>

                {/* Octave Shift modifier slider */}
                <div>
                  <div className="flex justify-between font-mono text-[8.5px] mb-1">
                    <span className="text-[#E5B13A]/45">OCTAVE_SHIFT</span>
                    <span className="text-[#E5B13A] font-bold">{params.octaveShift >= 0 ? `+${params.octaveShift}` : params.octaveShift}</span>
                  </div>
                  <input
                    type="range"
                    min="-2"
                    max="2"
                    step="1"
                    id="input_octaveShift"
                    value={params.octaveShift}
                    onChange={(e) => updateParams({ octaveShift: parseInt(e.target.value) })}
                    className="w-full"
                  />
                  <div className="flex justify-between font-mono text-[7px] text-[#E5B13A]/40 mt-1 uppercase">
                    <span>C1-FOUNDATION</span>
                    <span>MID-KEYS</span>
                    <span>LEAD_HIGHS</span>
                  </div>
                </div>
              </div>
            </div>

            {/* HIGH PRECISION ARPEGGIATOR CONFIG panel */}
            <div className="bg-[#050505] p-3 rounded-sm border border-[#E5B13A]/20">
              <label className="font-mono text-[9px] text-[#E5B13A]/70 block mb-2 tracking-widest uppercase">
                ARPEGGIATOR_ENGINE
              </label>
              
              <div className="space-y-3">
                {/* Arp mode trigger tabs */}
                <div>
                  <span className="font-mono text-[8px] text-[#E5B13A]/45 block mb-1 uppercase">ARP_CLOCK_ROUTINE</span>
                  <div className="grid grid-cols-3 gap-1">
                    {(['OFF', 'UP', 'DN', 'U/D', 'RND', 'CHD'] as ArpMode[]).map((m) => (
                      <button
                        key={m}
                        onClick={() => toggleArpeggiator(m)}
                        className={`font-mono text-[9px] p-1 rounded-sm border transition-all ${
                          params.arpMode === m 
                          ? 'bg-[#E5B13A] border-[#E5B13A] text-black font-bold font-mono' 
                          : 'bg-[#050505] border-[#E5B13A]/15 text-[#E5B13A]/60 hover:text-[#E5B13A]'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Arp BPM Sync offsets slider */}
                <div>
                  <div className="flex justify-between font-mono text-[8.5px] mb-1">
                    <span className="text-[#E5B13A]/45">ARP_INTERNAL_BPM</span>
                    <span className="text-[#E5B13A] font-bold">{params.arpBpm === 0 ? 'SYNC_M_BPM' : `${params.arpBpm} BPM`}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="240"
                    step="1"
                    id="input_arpBpm"
                    value={params.arpBpm}
                    onChange={(e) => updateParams({ arpBpm: parseInt(e.target.value) })}
                    className="w-full"
                  />
                  <div className="flex justify-between font-mono text-[7px] text-[#E5B13A]/40 mt-1 uppercase">
                    <span>SYNC_AUTO</span>
                    <span>120_BPM</span>
                    <span>FAST_240</span>
                  </div>
                </div>

                {/* Arp Gate/Release duration factor */}
                <div>
                  <div className="flex justify-between font-mono text-[8.5px] mb-1">
                    <span className="text-[#E5B13A]/45">ARP_GATE_LENGTH</span>
                    <span className="text-[#E5B13A] font-bold">{Math.round(params.arpGate * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="1.0"
                    step="0.05"
                    id="input_arpGate"
                    value={params.arpGate}
                    onChange={(e) => updateParams({ arpGate: parseFloat(e.target.value) })}
                    className="w-full"
                  />
                  <div className="flex justify-between font-mono text-[7px] text-[#E5B13A]/40 mt-1 uppercase">
                    <span>STACCATO</span>
                    <span>LEGATO</span>
                  </div>
                </div>
              </div>
            </div>

            {/* AUTOMATED PHRASE & SONG FORM SEQUENCER panel */}
            <div className="bg-[#050505] p-3 rounded-sm border border-[#E5B13A]/20">
              <div className="flex justify-between items-center mb-2">
                <label className="font-mono text-[9px] text-[#E5B13A]/70 tracking-widest uppercase">
                  THEMATIC_PHRASE_LOOPER
                </label>
                <button
                  onClick={togglePhraseSequencer}
                  className={`flex items-center gap-1 font-mono text-[9px] px-2 py-0.5 rounded-sm border transition-all ${
                    params.phraseEnable 
                    ? 'bg-red-500/10 border-red-500/40 text-red-500 font-bold' 
                    : 'bg-[#050505] border-[#E5B13A]/15 text-[#E5B13A]/60 hover:text-[#E5B13A]'
                  }`}
                >
                  {params.phraseEnable ? 'ACTIVE' : 'TRIGGER'}
                </button>
              </div>

              <div className="space-y-2">
                {/* Section Length in bars */}
                <div>
                  <div className="flex justify-between font-mono text-[8.5px] mb-1">
                    <span className="text-[#E5B13A]/45">BARS_SECTION_LENGTH</span>
                    <span className="text-[#E5B13A] font-bold">{params.sectionLength} BARS</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="8"
                    step="1"
                    id="input_sectionLength"
                    value={params.sectionLength}
                    onChange={(e) => updateParams({ sectionLength: parseInt(e.target.value) })}
                    className="w-full"
                  />
                </div>

                {/* Gate modes */}
                <div>
                  <span className="font-mono text-[8px] text-[#E5B13A]/45 block mb-1 uppercase">BEAT_GATE_DIAGRAM</span>
                  <select
                    value={params.gateMode}
                    onChange={(e) => updateParams({ gateMode: e.target.value as GateMode })}
                    className="w-full font-mono text-[10px] focus:outline-none"
                  >
                    <option value="normal">SLIDE / CROSSFADE ADSR</option>
                    <option value="hard_gate">HARD GATE [STACCATO COILS]</option>
                    <option value="hold">HOLD / CELL CONTINUITY</option>
                  </select>
                </div>

                {/* Silence intervals */}
                <div>
                  <div className="flex justify-between font-mono text-[8.5px] mb-1">
                    <span className="text-[#E5B13A]/45 font-mono">SILENT_DWELL_GAP</span>
                    <span className="text-[#E5B13A] font-bold">{params.silenceInterval} sec</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="5"
                    step="0.5"
                    id="input_silenceInterval"
                    value={params.silenceInterval}
                    onChange={(e) => updateParams({ silenceInterval: parseFloat(e.target.value) })}
                    className="w-full"
                  />
                </div>
              </div>
            </div>

          </div>

          {/* ACTIVE KEYBOARD DETAILS STATUS LINE */}
          <div className="bg-[#050505] p-2.5 rounded-sm border border-[#E5B13A]/20 flex flex-wrap items-center justify-between text-[#E5B13A]/70 font-mono text-[10px] gap-2">
            <div className="flex items-center gap-3">
              <span className="text-[#E5B13A]/45 block font-mono">STATUS_BUFFER:</span>
              <span>
                MIDI_LAST_TRIG: <span className="text-[#E5B13A] font-bold">{lastTriggeredMidi || 'NULL'}</span>
              </span>
              <span>
                VELOCITY_CAP: <span className="text-[#E5B13A] font-bold">{Math.round(velocity * 100)}%</span>
              </span>
            </div>
            
            {/* Velocity input slider */}
            <div className="flex items-center gap-2">
              <span className="text-[#E5B13A]/50 text-[9px]">KEY_VEL</span>
              <input
                type="range"
                min="0.2"
                max="1.0"
                step="0.05"
                value={velocity}
                onChange={(e) => setVelocity(parseFloat(e.target.value))}
                className="w-20"
              />
            </div>
          </div>

          {/* 2-OCTAVE INTERACTIVE PIANO KEYBOARD COMPONENT */}
          <div 
            className="select-none overflow-x-auto"
            onMouseLeave={() => setIsMouseDownOnPiano(false)}
          >
            <div 
              className="flex relative min-w-[640px] h-32 bg-[#050505] border border-[#E5B13A]/20 p-1.5 rounded-sm"
              onMouseDown={() => setIsMouseDownOnPiano(true)}
              onMouseUp={() => setIsMouseDownOnPiano(false)}
            >
              {pianoKeys.map((k, idx) => {
                const noteVal = OCTAVE_OFFSET + k.semitone;
                const constrainedVal = getConstrainedMidi(noteVal);
                const isTunedNode = noteVal === constrainedVal;
                
                // Check if this specific note is currently being held/played
                const isActive = activeNotes[noteVal] !== undefined || activeNotes[constrainedVal] !== undefined;

                if (k.isBlack) {
                  // BLACK KEYS: absolute positioning layered over previous white key
                  // calculate rendering percentage relative to keyboard scale width
                  const leftPercentage = (idx / pianoKeys.length) * 100;
                  return (
                    <button
                      key={`${k.note}-${idx}`}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        triggerNoteOn(noteVal);
                      }}
                      onMouseUp={(e) => {
                        e.stopPropagation();
                        triggerNoteOff(noteVal);
                      }}
                      onMouseEnter={() => {
                        if (isMouseDownOnPiano) triggerNoteOn(noteVal);
                      }}
                      onMouseLeave={() => {
                        triggerNoteOff(noteVal);
                      }}
                      style={{ left: `calc(${leftPercentage}% - 8px)` }}
                      className={`absolute top-1.5 h-18 w-5 z-20 transition-all rounded-b border ${
                        isActive
                        ? 'bg-[#E5B13A] border-[#E5B13A] text-black font-bold scale-[0.98]'
                        : isTunedNode
                          ? 'bg-[#050505] hover:bg-[#E5B13A]/20 border-[#E5B13A]/30 text-[#E5B13A]/60'
                          : 'bg-[#050505]/20 border-[#E5B13A]/10 text-stone-800 pointer-events-none opacity-20'
                      }`}
                      title={`${k.note}4 - Constrained: ${isTunedNode ? 'LEGAL' : 'MUTED'}`}
                    >
                      <span className="absolute bottom-1 left-0 right-0 font-mono text-[6px] text-center tracking-tighter">
                        {isTunedNode ? k.note : '•'}
                      </span>
                    </button>
                  );
                } else {
                  // WHITE KEYS
                  return (
                    <button
                      key={`${k.note}-${idx}`}
                      onMouseDown={() => triggerNoteOn(noteVal)}
                      onMouseUp={() => triggerNoteOff(noteVal)}
                      onMouseEnter={() => {
                        if (isMouseDownOnPiano) triggerNoteOn(noteVal);
                      }}
                      onMouseLeave={() => triggerNoteOff(noteVal)}
                      className={`flex-1 h-full flex flex-col justify-end pb-2 items-center transition-all border rounded-b z-10 ${
                        isActive
                        ? 'bg-[#E5B13A] border-[#E5B13A] text-black font-bold scale-[0.99] shadow-inner'
                        : isTunedNode
                          ? 'bg-[#050505] hover:bg-[#E5B13A]/10 border-[#E5B13A]/25 text-[#E5B13A]'
                          : 'bg-stone-950/20 border-transparent text-stone-700 opacity-20 pointer-events-none'
                      }`}
                      title={`${k.note}4 - Constrained: ${isTunedNode ? 'LEGAL' : 'MUTED'}`}
                    >
                      <span className="font-mono text-[8px] text-center mb-1">
                        {isTunedNode ? engine.getNoteName(noteVal + (params.octaveShift * 12)) : '✖'}
                      </span>
                      <span className="font-mono text-[6px] tracking-widest opacity-40">
                        {isTunedNode ? (ASCII_KEY_MAP[Object.keys(ASCII_KEY_MAP)[idx]] || '') : ''}
                      </span>
                    </button>
                  );
                }
              })}
            </div>
            
            {/* ASCII key labels instruction label below keyboard */}
            <div className="font-mono text-[8px] text-[#E5B13A]/40 mt-2 text-center select-none">
              [PIANO DESKTOP ASCII MAP: KEYS 'A' to 'J' mapped to natural white scale notes. BLACK keys mapped to 'W', 'E', 'T', 'Y', 'U' row]
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
