/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { SynthPreset, GhostMovementMode } from '../types';
import { ShieldAlert, Sliders } from 'lucide-react';

interface GhostModePanelProps {
  params: SynthPreset;
  updateParams: (newParams: Partial<SynthPreset>) => void;
}

interface SliderMeta {
  key: keyof SynthPreset;
  label: string;
  min: number;
  max: number;
}

// Full array of all sliders that can be modulated automatically by the Ghost engine
export const MODULATION_SLIDERS: SliderMeta[] = [
  { key: 'bpm', label: 'GLOBAL BPM', min: 40, max: 240 },
  { key: 'carrierDetune', label: 'OP1 DETUNE', min: -100, max: 100 },
  { key: 'carrierAttack', label: 'OP1 ATTACK', min: 0.001, max: 2.0 },
  { key: 'carrierDecay', label: 'OP1 DECAY', min: 0.001, max: 4.0 },
  { key: 'carrierSustain', label: 'OP1 SUSTAIN', min: 0.0, max: 1.0 },
  { key: 'carrierRelease', label: 'OP1 RELEASE', min: 0.005, max: 5.0 },
  { key: 'lfoRate', label: 'OP1 LFO RATE', min: 0.1, max: 20 },
  { key: 'lfoDepth', label: 'OP1 LFO DEPTH', min: 0, max: 100 },
  
  { key: 'modIndex', label: 'OP2 INDEX_OF_MOD', min: 0, max: 15.0 },
  { key: 'modAttack', label: 'OP2 ATTACK', min: 0.001, max: 2.0 },
  { key: 'modDecay', label: 'OP2 DECAY', min: 0.001, max: 4.0 },
  { key: 'modSustain', label: 'OP2 SUSTAIN', min: 0.0, max: 1.0 },
  { key: 'modRelease', label: 'OP2 RELEASE', min: 0.005, max: 5.0 },
  { key: 'modPitchAttack', label: 'OP2 PITCH_ATT', min: 0.001, max: 2.0 },
  { key: 'modPitchRelease', label: 'OP2 PITCH_REL', min: 0.005, max: 3.0 },
  { key: 'modPitchDepth', label: 'OP2 PITCH_DEP', min: -24, max: 24 },
  
  { key: 'delayTime', label: 'DELAY TIME', min: 0.01, max: 1.5 },
  { key: 'delayMix', label: 'DELAY MIX', min: 0, max: 100 },
  { key: 'chorusRate', label: 'CHORUS RATE', min: 0.1, max: 8 },
  { key: 'chorusDepth', label: 'CHORUS DEPTH', min: 0, max: 100 },
  { key: 'reverbSize', label: 'REVERB ROOM', min: 0.05, max: 1.0 },
  { key: 'reverbDamping', label: 'REVERB DAMPING', min: 0.0, max: 0.95 },
  { key: 'reverbMix', label: 'REVERB MIX', min: 0, max: 100 },
  { key: 'panSpeed', label: 'PAN Speed', min: 0, max: 5.0 },
  { key: 'arpBpm', label: 'ARP_INTERNAL_BPM', min: 0, max: 240 },
  { key: 'arpGate', label: 'ARP_GATE', min: 0.1, max: 1.0 },

  { key: 'particleScale', label: 'P_SCALE', min: 0.1, max: 4.0 },
  { key: 'particleSpeed', label: 'P_SPEED', min: 0.1, max: 4.0 },
  { key: 'colorIntensity', label: 'COL_INTENSITY', min: 0.1, max: 3.0 },
  { key: 'trailLength', label: 'TRAIL_LENGTH', min: 0.05, max: 0.95 }
];

export default function GhostModePanel({ params, updateParams }: GhostModePanelProps) {
  const [showGhostPanel, setShowGhostPanel] = useState<boolean>(true);

  // Toggle single slider in isolation matrix
  const handleToggleSlider = (key: string) => {
    const nextGrid = { ...params.ghostEnabledSliders };
    nextGrid[key] = !nextGrid[key];
    updateParams({ ghostEnabledSliders: nextGrid });
  };

  const handleSelectAll = () => {
    const nextGrid: { [key: string]: boolean } = {};
    MODULATION_SLIDERS.forEach((s) => {
      nextGrid[s.key] = true;
    });
    updateParams({ ghostEnabledSliders: nextGrid });
  };

  const handleSelectNone = () => {
    updateParams({ ghostEnabledSliders: {} });
  };

  const handleSelectRandom = () => {
    const nextGrid: { [key: string]: boolean } = {};
    MODULATION_SLIDERS.forEach((s) => {
      nextGrid[s.key] = Math.random() < 0.5;
    });
    updateParams({ ghostEnabledSliders: nextGrid });
  };

  return (
    <div id="ghost_mode_section" className="bg-[#050505] gold-border rounded-sm p-4 flex flex-col justify-between">
      
      {/* Header section with status triggers */}
      <div className="flex items-center justify-between border-b border-[#E5B13A]/25 pb-3 mb-4">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-[#E5B13A]" />
          <h2 className="font-mono text-xs font-bold text-[#E5B13A] tracking-widest uppercase">05. GHOST_CHAOS_ENGINE</h2>
        </div>
        
        <div className="flex items-center gap-2">
          {/* Main Ghost mode trigger switch */}
          <button
            onClick={() => updateParams({ ghostEnable: !params.ghostEnable })}
            className={`font-mono text-[9px] px-2.5 py-0.5 rounded-sm border transition-all ${
              params.ghostEnable 
              ? 'bg-[#E5B13A] border-[#E5B13A] text-black font-bold shadow-[0_0_8px_rgba(229,177,58,0.3)]' 
              : 'bg-[#050505] border-[#E5B13A]/30 text-[#E5B13A]/70 hover:text-[#E5B13A]'
            }`}
          >
            {params.ghostEnable ? 'SYSTEM: ACTIVE' : 'SYSTEM: STANDBY'}
          </button>

          <button
            onClick={() => setShowGhostPanel(!showGhostPanel)}
            className="font-mono text-[9px] bg-[#050505] px-2 py-0.5 rounded-sm text-[#E5B13A]/70 hover:text-[#E5B13A] transition-colors border border-[#E5B13A]/20"
          >
            {showGhostPanel ? 'HIDE' : 'SHOW'}
          </button>
        </div>
      </div>

      {showGhostPanel && (
        <div className="space-y-4">
          
          {/* Performance Rate & Movement Mode controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Morph routines */}
            <div className="bg-[#050505] p-3 rounded-sm border border-[#E5B13A]/20">
              <span className="font-mono text-[8px] text-[#E5B13A]/50 block mb-1 uppercase">AUTO_MOVE_ROUTINE</span>
              <select
                value={params.ghostMovementMode}
                onChange={(e) => updateParams({ ghostMovementMode: e.target.value as GhostMovementMode })}
                className="w-full font-mono text-xs bg-[#050505] border border-[#E5B13A]/30 rounded-sm p-1 text-[#E5B13A] focus:outline-none focus:border-[#E5B13A]"
              >
                <option value="linear_morph">PROGRESSIVE_LINEAR_MORPH [SLIDE]</option>
                <option value="random_jump">AUTOMATED_RANDOM_JUMP [SNAP]</option>
              </select>
              
              <div className="mt-2 text-[8px] font-mono text-[#E5B13A]/40 uppercase tracking-tight">
                {params.ghostMovementMode === 'linear_morph' 
                  ? 'MORPH: Gradual drift over several clock frames for organic synth performances.' 
                  : 'SNAP: Spontaneous values jump instantly on each automation pulse.'
                }
              </div>
            </div>

            {/* Speeds */}
            <div className="bg-[#050505] p-3 rounded-sm border border-[#E5B13A]/20">
              <div className="flex justify-between font-mono text-[8.5px] mb-1">
                <span className="text-[#E5B13A]/50 uppercase">AUTOMATION_CLOCK_RATE</span>
                <span className="text-[#E5B13A] font-bold">{(params.ghostRate).toFixed(1)} moves/sec</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="5.0"
                step="0.1"
                id="input_ghostRate"
                value={params.ghostRate}
                onChange={(e) => updateParams({ ghostRate: parseFloat(e.target.value) })}
                className="w-full"
              />
              <div className="flex justify-between font-mono text-[7px] text-[#E5B13A]/40 mt-1 uppercase">
                <span>SLOW_DRIFT</span>
                <span>FAST_DYNAMIC</span>
              </div>
            </div>

          </div>

          {/* Slider matrix checkboxes boundaries */}
          <div className="bg-[#050505] p-3 rounded-sm border border-[#E5B13A]/20">
            <div className="flex flex-wrap items-center justify-between border-b border-[#E5B13A]/20 pb-2 mb-3 gap-2">
              <div className="flex items-center gap-1.5 font-mono text-[8.5px] text-[#E5B13A]/60">
                <Sliders className="w-3.5 h-3.5 text-[#E5B13A]" />
                <span className="uppercase">PARAMETER_ISOLATION_FILTER_MATRIX [SELECT_INDIVIDUALS]</span>
              </div>

              {/* Matrix quick selection actions */}
              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleSelectAll}
                  className="font-mono text-[8px] bg-[#050505] border border-[#E5B13A]/30 hover:border-[#E5B13A] px-2 py-0.5 rounded-sm text-[#E5B13A]/70 hover:text-[#E5B13A]"
                >
                  [ALL]
                </button>
                <button
                  onClick={handleSelectNone}
                  className="font-mono text-[8px] bg-[#050505] border border-[#E5B13A]/30 hover:border-[#E5B13A] px-2 py-0.5 rounded-sm text-[#E5B13A]/70 hover:text-[#E5B13A]"
                >
                  [NONE]
                </button>
                <button
                  onClick={handleSelectRandom}
                  className="font-mono text-[8px] bg-[#050505] border border-[#E5B13A]/30 hover:border-[#E5B13A] px-2 py-0.5 rounded-sm text-[#E5B13A]/70 hover:text-[#E5B13A]"
                >
                  [RANDOM]
                </button>
              </div>
            </div>

            {/* Checkbox grid with responsive columns */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 max-h-[140px] overflow-y-auto pr-1">
              {MODULATION_SLIDERS.map((s) => {
                const isEnabled = !!params.ghostEnabledSliders[s.key];
                return (
                  <button
                    key={`mat-${s.key}`}
                    onClick={() => handleToggleSlider(s.key as string)}
                    className={`flex items-center gap-1.5 p-1 rounded-sm font-mono text-[8px] border text-left transition-colors truncate ${
                      isEnabled 
                      ? 'bg-[#E5B13A]/10 border-[#E5B13A]/60 text-[#E5B13A] font-bold shadow-[0_0_4px_rgba(229,177,58,0.1)]' 
                      : 'bg-[#050505]/50 border-neutral-800/40 text-stone-600 hover:text-[#E5B13A]/60'
                    }`}
                  >
                    <span>{isEnabled ? '◼' : '☐'}</span>
                    <span className="truncate uppercase">{s.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
