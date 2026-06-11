/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { FMEngine } from '../audio/audioEngine';
import { SynthPreset } from '../types';
import { Cpu, Waves, Volume2 } from 'lucide-react';

interface SoundEnginePanelsProps {
  engine: FMEngine;
  params: SynthPreset;
  updateParams: (newParams: Partial<SynthPreset>) => void;
}

const RATIO_OPTIONS = [0.25, 0.5, 0.75, 1.0, 1.33, 1.5, 1.618, 2.0, 3.0, 5.0, 8.0, 13.0, 21.0];

export default function SoundEnginePanels({ engine, params, updateParams }: SoundEnginePanelsProps) {
  const [showOperators, setShowOperators] = useState<boolean>(true);
  const [showEffects, setShowEffects] = useState<boolean>(true);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      
      {/* ================= 1. CARRIER & MODULATOR DUAL-OPERATOR CORE ================= */}
      <div id="operators_section" className="bg-[#050505] gold-border rounded-sm p-4 flex flex-col justify-between">
        
        {/* Header border section */}
        <div className="flex items-center justify-between border-b border-[#E5B13A]/25 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#E5B13A]" />
            <h2 className="font-mono text-xs font-bold text-[#E5B13A] tracking-widest uppercase">03. FM_ALGORITHMIC_OPERATORS</h2>
          </div>
          <button
            onClick={() => setShowOperators(!showOperators)}
            className="font-mono text-[9px] bg-[#050505] px-2 py-0.5 rounded-sm text-[#E5B13A]/70 hover:text-[#E5B13A] transition-colors border border-[#E5B13A]/20"
          >
            {showOperators ? 'HIDE_OPS' : 'SHOW_OPS'}
          </button>
        </div>

        {showOperators && (
          <div className="space-y-4">
            
            {/* Operator 1: Carrier (the speaker/exciter) */}
            <div className="bg-[#050505] p-3 rounded-sm border border-[#E5B13A]/20">
              <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-[#E5B13A]/10">
                <span className="font-mono text-[9px] text-[#E5B13A] font-bold bg-[#E5B13A]/10 px-1.5 py-0.5 rounded-sm border border-[#E5B13A]/30 uppercase tracking-wider">
                  OP_1: CARRIER [VOICE EXCITOR]
                </span>
                <span className="font-mono text-[8px] text-[#E5B13A]/55">SINE WAVEFORMS</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Ratio dropdown */}
                <div>
                  <span className="font-mono text-[8px] text-[#E5B13A]/50 block mb-1 uppercase">C_RATIO_MULTIPLIER</span>
                  <select
                    value={params.carrierRatio}
                    onChange={(e) => updateParams({ carrierRatio: parseFloat(e.target.value) })}
                    className="w-full font-mono text-xs bg-[#050505] border border-[#E5B13A]/30 rounded-sm text-[#E5B13A] focus:outline-none focus:border-[#E5B13A]"
                  >
                    {RATIO_OPTIONS.map((r) => (
                      <option key={`c-${r}`} value={r}>
                        {r === 1.618 ? '1.618 [GOLDEN PHI]' : `${r}.0Hz ratio`}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Detune slider */}
                <div>
                  <div className="flex justify-between font-mono text-[8.5px] mb-1">
                    <span className="text-[#E5B13A]/50 uppercase">C_DETUNE</span>
                    <span className="text-[#E5B13A] font-bold">{params.carrierDetune} cents</span>
                  </div>
                  <input
                    type="range"
                    min="-100"
                    max="100"
                    step="1"
                    id="input_carrierDetune"
                    value={params.carrierDetune}
                    onChange={(e) => updateParams({ carrierDetune: parseInt(e.target.value) })}
                    className="w-full"
                  />
                </div>
              </div>

              {/* Carrier ADSR Envelopes sliders row */}
              <div className="mt-3">
                <span className="font-mono text-[8px] text-[#E5B13A]/45 block mb-2 uppercase">CARRIER_ADSR_ENVELOPE</span>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { key: 'carrierAttack', label: 'A (ATT)', min: 0.001, max: 2.0, step: 0.05, suffix: 's' },
                    { key: 'carrierDecay', label: 'D (DEC)', min: 0.001, max: 4.0, step: 0.05, suffix: 's' },
                    { key: 'carrierSustain', label: 'S (SUS)', min: 0.0, max: 1.0, step: 0.05, suffix: '%' },
                    { key: 'carrierRelease', label: 'R (REL)', min: 0.005, max: 5.0, step: 0.05, suffix: 's' }
                  ].map((env) => (
                    <div key={env.key} className="bg-[#050505] p-1.5 rounded-sm border border-[#E5B13A]/15 text-center">
                      <span className="font-mono text-[8px] text-[#E5B13A]/50 block mb-1 uppercase">{env.label}</span>
                      <input
                        type="range"
                        min={env.min}
                        max={env.max}
                        step={env.step}
                        id={`input_${env.key}`}
                        value={params[env.key as keyof SynthPreset] as number}
                        onChange={(e) => updateParams({ [env.key]: parseFloat(e.target.value) })}
                        className="w-full"
                      />
                      <span className="font-mono text-[8px] text-[#E5B13A] block mt-1 font-bold">
                        {env.key === 'carrierSustain' 
                          ? `${Math.round((params[env.key as keyof SynthPreset] as number) * 100)}${env.suffix}` 
                          : `${(params[env.key as keyof SynthPreset] as number).toFixed(2)}${env.suffix}`
                        }
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Carrier LFO settings */}
              <div className="mt-3 bg-[#050505] p-2.5 rounded-sm border border-[#E5B13A]/20 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-mono text-[8.5px] text-[#E5B13A]/60">
                  <Waves className="w-3.5 h-3.5 text-[#E5B13A]" />
                  <span className="uppercase font-mono">CARRIER_PITCH_LFO</span>
                </div>

                <div className="flex items-center gap-4 flex-1 justify-end min-w-[200px]">
                  {/* LFO Rate */}
                  <div className="flex-1 max-w-[120px]">
                    <div className="flex justify-between font-mono text-[8px] mb-0.5 text-[#E5B13A]/45">
                      <span>LFO_RATE</span>
                      <span className="text-[#E5B13A] font-bold">{params.lfoRate.toFixed(1)}Hz</span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="20"
                      step="0.1"
                      id="input_lfoRate"
                      value={params.lfoRate}
                      onChange={(e) => updateParams({ lfoRate: parseFloat(e.target.value) })}
                      className="w-full animate-none"
                    />
                  </div>

                  {/* LFO Depth */}
                  <div className="flex-1 max-w-[120px]">
                    <div className="flex justify-between font-mono text-[8px] mb-0.5 text-[#E5B13A]/45">
                      <span>LFO_DEPTH</span>
                      <span className="text-[#E5B13A] font-bold">{params.lfoDepth.toFixed(0)}Hz</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="1"
                      id="input_lfoDepth"
                      value={params.lfoDepth}
                      onChange={(e) => updateParams({ lfoDepth: parseFloat(e.target.value) })}
                      className="w-full"
                    />
                  </div>
                </div>
              </div>

            </div>

            {/* Operator 2: Modulator (controls sideband timbre) */}
            <div className="bg-[#050505] p-3 rounded-sm border border-[#E5B13A]/20">
              
              <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-[#E5B13A]/10">
                <span className="font-mono text-[9px] text-[#E5B13A] font-bold bg-[#E5B13A]/10 px-1.5 py-0.5 rounded-sm border border-[#E5B13A]/30 uppercase tracking-wider">
                  OP_2: MODULATOR [HARMONIC SPECTRA COIL]
                </span>
                <span className="font-mono text-[8px] text-[#E5B13A]/55">SINE WAVEFORMS</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Ratio dropdown */}
                <div>
                  <span className="font-mono text-[8px] text-[#E5B13A]/50 block mb-1 uppercase">M_RATIO_MULTIPLIER</span>
                  <select
                    value={params.modRatio}
                    onChange={(e) => updateParams({ modRatio: parseFloat(e.target.value) })}
                    className="w-full font-mono text-xs bg-[#050505] border border-[#E5B13A]/30 rounded-sm text-[#E5B13A] focus:outline-none focus:border-[#E5B13A]"
                  >
                    {RATIO_OPTIONS.map((r) => (
                      <option key={`m-${r}`} value={r}>
                        {r === 1.618 ? '1.618 [GOLDEN PHI]' : `${r}.0Hz ratio`}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Index of Modulation slider */}
                <div className="md:col-span-2">
                  <div className="flex justify-between font-mono text-[8.5px] mb-1">
                    <span className="text-[#E5B13A]/50 uppercase">INDEX_OF_MODULATION [TIMBRE_GLOW]</span>
                    <span className="text-[#E5B13A] font-bold">{params.modIndex.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="15.0"
                    step="0.1"
                    id="input_modIndex"
                    value={params.modIndex}
                    onChange={(e) => updateParams({ modIndex: parseFloat(e.target.value) })}
                    className="w-full"
                  />
                  <div className="flex justify-between font-mono text-[7px] text-[#E5B13A]/40 mt-1 uppercase">
                    <span>PURE_SINE</span>
                    <span>FLUTE_BELLS</span>
                    <span>DISTORTED_METAL</span>
                  </div>
                </div>
              </div>

              {/* Modulator ADSR Envelopes sliders row */}
              <div className="mt-3">
                <span className="font-mono text-[8px] text-[#E5B13A]/45 block mb-2 uppercase">MODULATOR_INDEX_ENVELOPE</span>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { key: 'modAttack', label: 'A (ATT)', min: 0.001, max: 2.0, step: 0.05, suffix: 's' },
                    { key: 'modDecay', label: 'D (DEC)', min: 0.001, max: 4.0, step: 0.05, suffix: 's' },
                    { key: 'modSustain', label: 'S (SUS)', min: 0.0, max: 1.0, step: 0.05, suffix: '%' },
                    { key: 'modRelease', label: 'R (REL)', min: 0.005, max: 5.0, step: 0.05, suffix: 's' }
                  ].map((env) => (
                    <div key={env.key} className="bg-[#050505] p-1.5 rounded-sm border border-[#E5B13A]/15 text-center">
                      <span className="font-mono text-[8px] text-[#E5B13A]/50 block mb-1 uppercase">{env.label}</span>
                      <input
                        type="range"
                        min={env.min}
                        max={env.max}
                        step={env.step}
                        id={`input_${env.key}`}
                        value={params[env.key as keyof SynthPreset] as number}
                        onChange={(e) => updateParams({ [env.key]: parseFloat(e.target.value) })}
                        className="w-full"
                      />
                      <span className="font-mono text-[8px] text-[#E5B13A] block mt-1 font-bold">
                        {env.key === 'modSustain' 
                          ? `${Math.round((params[env.key as keyof SynthPreset] as number) * 100)}${env.suffix}` 
                          : `${(params[env.key as keyof SynthPreset] as number).toFixed(2)}${env.suffix}`
                        }
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Modulator dedicated PITCH ENVELOPE settings */}
              <div className="mt-3 bg-[#050505] p-2.5 rounded-sm border border-[#E5B13A]/20">
                <span className="font-mono text-[8.5px] text-[#E5B13A]/60 block mb-2 tracking-wider uppercase">
                  M_PITCH_ENVELOPE [FLEX_SIDEBANDS]
                </span>

                <div className="grid grid-cols-3 gap-3">
                  {/* Pitch Attack */}
                  <div>
                    <div className="flex justify-between font-mono text-[8px] text-[#E5B13A]/45 mb-1">
                      <span>P_ATTACK</span>
                      <span className="text-[#E5B13A] font-bold">{params.modPitchAttack.toFixed(2)}s</span>
                    </div>
                    <input
                      type="range"
                      min="0.001"
                      max="2.0"
                      step="0.05"
                      id="input_modPitchAttack"
                      value={params.modPitchAttack}
                      onChange={(e) => updateParams({ modPitchAttack: parseFloat(e.target.value) })}
                      className="w-full"
                    />
                  </div>

                  {/* Pitch Release */}
                  <div>
                    <div className="flex justify-between font-mono text-[8px] text-[#E5B13A]/45 mb-1">
                      <span>P_RELEASE</span>
                      <span className="text-[#E5B13A] font-bold">{params.modPitchRelease.toFixed(2)}s</span>
                    </div>
                    <input
                      type="range"
                      min="0.005"
                      max="3.0"
                      step="0.05"
                      id="input_modPitchRelease"
                      value={params.modPitchRelease}
                      onChange={(e) => updateParams({ modPitchRelease: parseFloat(e.target.value) })}
                      className="w-full"
                    />
                  </div>

                  {/* Pitch Depth (semitones) */}
                  <div>
                    <div className="flex justify-between font-mono text-[8px] text-[#E5B13A]/45 mb-1">
                      <span>P_DEPTH</span>
                      <span className="text-[#E5B13A] font-bold">{params.modPitchDepth > 0 ? `+${params.modPitchDepth}` : params.modPitchDepth}ST</span>
                    </div>
                    <input
                      type="range"
                      min="-24"
                      max="24"
                      step="1"
                      id="input_modPitchDepth"
                      value={params.modPitchDepth}
                      onChange={(e) => updateParams({ modPitchDepth: parseInt(e.target.value) })}
                      className="w-full"
                    />
                  </div>
                </div>
              </div>

            </div>

          </div>
        )}
      </div>

      {/* ================= 2. MASTER EFFECTS CHAIN (SPATIAL & TIME REVERB) ================= */}
      <div id="effects_section" className="bg-[#050505] gold-border rounded-sm p-4 flex flex-col justify-between">
        
        {/* Header border section */}
        <div className="flex items-center justify-between border-b border-[#E5B13A]/25 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-[#E5B13A]" />
            <h2 className="font-mono text-xs font-bold text-[#E5B13A] tracking-widest uppercase">04. MASTER_DSP_EFFECT_CHAIN</h2>
          </div>
          <button
            onClick={() => setShowEffects(!showEffects)}
            className="font-mono text-[9px] bg-[#050505] px-2 py-0.5 rounded-sm text-[#E5B13A]/70 hover:text-[#E5B13A] transition-colors border border-[#E5B13A]/20"
          >
            {showEffects ? 'HIDE_FX' : 'SHOW_FX'}
          </button>
        </div>

        {showEffects && (
          <div className="space-y-3 flex-1 flex flex-col justify-between">
            
            {/* Delay & Chorus in grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              
              {/* Stereo Delay Panel */}
              <div className="bg-[#050505] p-2.5 rounded-sm border border-[#E5B13A]/20">
                <span className="font-mono text-[8.5px] text-[#E5B13A]/60 block mb-2 tracking-wider uppercase">
                  STEREO_DELAY [ECHO_SPACE]
                </span>

                <div className="space-y-2">
                  <div>
                    <div className="flex justify-between font-mono text-[8px] text-[#E5B13A]/50 mb-0.5">
                      <span>DELAY_TIME</span>
                      <span className="text-[#E5B13A] font-bold">{params.delayTime.toFixed(2)}s</span>
                    </div>
                    <input
                      type="range"
                      min="0.01"
                      max="1.5"
                      step="0.05"
                      id="input_delayTime"
                      value={params.delayTime}
                      onChange={(e) => updateParams({ delayTime: parseFloat(e.target.value) })}
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between font-mono text-[8px] text-[#E5B13A]/50 mb-0.5">
                      <span>DELAY_WET_MIX</span>
                      <span className="text-[#E5B13A] font-bold">{params.delayMix.toFixed(0)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="2"
                      id="input_delayMix"
                      value={params.delayMix}
                      onChange={(e) => updateParams({ delayMix: parseFloat(e.target.value) })}
                      className="w-full"
                    />
                  </div>
                </div>
              </div>

              {/* Pitch-Mod Chorus Panel */}
              <div className="bg-[#050505] p-2.5 rounded-sm border border-[#E5B13A]/20">
                <span className="font-mono text-[8.5px] text-[#E5B13A]/60 block mb-2 tracking-wider uppercase">
                  CHORUS_ENGINE [Timbre Detune Thicken]
                </span>

                <div className="space-y-2">
                  <div>
                    <div className="flex justify-between font-mono text-[8px] text-[#E5B13A]/50 mb-0.5">
                      <span>CHORUS_RATE</span>
                      <span className="text-[#E5B13A] font-bold">{params.chorusRate.toFixed(1)}Hz</span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="8"
                      step="0.1"
                      id="input_chorusRate"
                      value={params.chorusRate}
                      onChange={(e) => updateParams({ chorusRate: parseFloat(e.target.value) })}
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between font-mono text-[8px] text-[#E5B13A]/50 mb-0.5">
                      <span>CHORUS_DEPTH</span>
                      <span className="text-[#E5B13A] font-bold">{params.chorusDepth.toFixed(0)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      id="input_chorusDepth"
                      value={params.chorusDepth}
                      onChange={(e) => updateParams({ chorusDepth: parseFloat(e.target.value) })}
                      className="w-full"
                    />
                  </div>
                </div>
              </div>

            </div>

            {/* Programmatic Convolver Reverb Panel */}
            <div className="bg-[#050505] p-2.5 rounded-sm border border-[#E5B13A]/20">
              <span className="font-mono text-[8.5px] text-[#E5B13A]/60 block mb-2 tracking-wider uppercase">
                PROGRAMMATIC_CONVOLVER_REVERB [LUSH HALL MODEL]
              </span>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-2 mb-1">
                {/* Room Size */}
                <div className="bg-[#050505] p-1.5 rounded-sm border border-[#E5B13A]/15">
                  <div className="flex justify-between font-mono text-[8px] text-[#E5B13A]/50 mb-0.5">
                    <span>ROOM_SIZE</span>
                    <span className="text-[#E5B13A] font-bold">{Math.round(params.reverbSize * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.05"
                    max="1.0"
                    step="0.05"
                    id="input_reverbSize"
                    value={params.reverbSize}
                    onChange={(e) => updateParams({ reverbSize: parseFloat(e.target.value) })}
                    className="w-full"
                  />
                </div>

                {/* Damping */}
                <div className="bg-[#050505] p-1.5 rounded-sm border border-[#E5B13A]/15">
                  <div className="flex justify-between font-mono text-[8px] text-[#E5B13A]/50 mb-0.5">
                    <span>BF_DAMPING</span>
                    <span className="text-[#E5B13A] font-bold">{Math.round(params.reverbDamping * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.0"
                    max="0.95"
                    step="0.05"
                    id="input_reverbDamping"
                    value={params.reverbDamping}
                    onChange={(e) => updateParams({ reverbDamping: parseFloat(e.target.value) })}
                    className="w-full"
                  />
                </div>

                {/* Pre-Delay */}
                <div className="bg-[#050505] p-1.5 rounded-sm border border-[#E5B13A]/15">
                  <div className="flex justify-between font-mono text-[8px] text-[#E5B13A]/50 mb-0.5">
                    <span>PRE_DELAY</span>
                    <span className="text-[#E5B13A] font-bold">{params.reverbPreDelay}ms</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="250"
                    step="5"
                    id="input_reverbPreDelay"
                    value={params.reverbPreDelay}
                    onChange={(e) => updateParams({ reverbPreDelay: parseInt(e.target.value) })}
                    className="w-full"
                  />
                </div>

                {/* Wet mix */}
                <div className="bg-[#050505] p-1.5 rounded-sm border border-[#E5B13A]/15">
                  <div className="flex justify-between font-mono text-[8px] text-[#E5B13A]/50 mb-0.5">
                    <span>REV_WET_MIX</span>
                    <span className="text-[#E5B13A] font-bold">{params.reverbMix.toFixed(0)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    id="input_reverbMix"
                    value={params.reverbMix}
                    onChange={(e) => updateParams({ reverbMix: parseFloat(e.target.value) })}
                    className="w-full"
                  />
                </div>
              </div>
            </div>

            {/* Custom Golden Spiral Panning and Width Panel */}
            <div className="bg-[#050505] p-2.5 rounded-sm border border-[#E5B13A]/20">
              <div className="flex flex-wrap items-center justify-between mb-2">
                <span className="font-mono text-[8.5px] text-[#E5B13A]/60 tracking-wider uppercase">
                  CONTINUOUS_STEREO_PAN_ENGINE
                </span>

                {/* Fibonacci panning mode toggle */}
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={params.panFibonacciMode}
                    onChange={(e) => updateParams({ panFibonacciMode: e.target.checked })}
                    className="rounded-sm text-[#E5B13A] bg-[#050505] border-[#E5B13A]/30 focus:ring-0 accent-[#E5B13A]"
                  />
                  <span className="font-mono text-[8.5px] text-[#E5B13A]/70 hover:text-[#E5B13A] transition-colors uppercase">
                    FIBONACCI_PAN_MODE [ϕ SHIFTS]
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Pan cycle Speed */}
                <div>
                  <div className="flex justify-between font-mono text-[8px] text-[#E5B13A]/50 mb-1">
                    <span>PAN_SPEED_CYCLE</span>
                    <span className="text-[#E5B13A] font-bold">{params.panSpeed.toFixed(2)} Hz</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="5.0"
                    step="0.05"
                    id="input_panSpeed"
                    value={params.panSpeed}
                    onChange={(e) => updateParams({ panSpeed: parseFloat(e.target.value) })}
                    className="w-full"
                  />
                </div>

                {/* Dynamic visual of pan sweep */}
                <div className="bg-[#050505] rounded-sm border border-[#E5B13A]/15 h-10 relative flex items-center justify-center px-3">
                  <div className="w-full h-0.5 bg-[#E5B13A]/20 relative">
                    <div 
                      className="absolute w-2 h-2 rounded-full bg-[#E5B13A] -top-0.5 transition-all shadow-[0_0_6px_#E5B13A]"
                      style={{ 
                        left: `${50 + (params.panSpeed > 0 ? Math.sin(Date.now() * 0.003 * params.panSpeed) : 0) * 45}%`,
                        transform: 'translateX(-50%)'
                      }}
                    />
                  </div>
                  <div className="absolute top-1 text-[6.5px] font-mono text-[#E5B13A]/40 flex justify-between w-full px-2 uppercase">
                    <span>LEFT_CHANNEL</span>
                    <span>CENTER</span>
                    <span>RIGHT_CHANNEL</span>
                  </div>
                </div>
              </div>
            </div>

          </div>
        )}
      </div>

    </div>
  );
}
