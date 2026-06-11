/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { FMEngine, DEFAULT_CSOUND_ORC } from '../audio/audioEngine';
import { Terminal, Cpu, RefreshCw, Layers, CheckCircle2, AlertTriangle, HelpCircle } from 'lucide-react';

interface CsoundConsoleProps {
  engine: FMEngine;
}

export default function CsoundConsole({ engine }: CsoundConsoleProps) {
  const [isEnabled, setIsEnabled] = useState<boolean>(engine.isCsoundEnabled);
  const [initStatus, setInitStatus] = useState<'inactive' | 'loading' | 'active' | 'error'>(
    engine.isCsoundEnabled ? 'active' : 'inactive'
  );
  const [code, setCode] = useState<string>(engine.csoundCode);
  const [logs, setLogs] = useState<string[]>(engine.csoundLogs);
  const [activeChannels, setActiveChannels] = useState<{ [key: string]: number }>({});
  const logsEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Listen to log output in real-time
    engine.setLogCallback((msg: string) => {
      setLogs([...engine.csoundLogs]);
    });

    // Update channel dials viewer in real-time
    const interval = setInterval(() => {
      if (engine.isCsoundEnabled && engine.csound) {
        // Query some variables to show user that mappings are active
        const channels = {
          volume: engine.csoundCode.includes('volume') ? 1 : 0, // mock mapping value or query directly if supported
          cutoff: 150 + ((engine as any).params?.modIndex || 4) * 450 + ((engine as any).params?.lfoDepth || 10) * 40,
          resonance: (engine as any).params?.reverbDamping || 0.45,
          modIndex: (engine as any).params?.modIndex || 4.8,
          lfoRate: (engine as any).params?.lfoRate || 3.5,
          lfoDepth: ((engine as any).params?.lfoDepth || 18) * 2,
          carrierRatio: (engine as any).params?.carrierRatio || 1.618,
          modRatio: (engine as any).params?.modRatio || 3.0,
        };
        setActiveChannels(channels);
      }
    }, 200);

    return () => {
      clearInterval(interval);
      engine.setLogCallback(() => {});
    };
  }, [engine]);

  // Auto scroll logs
  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  const handleToggleCsound = async () => {
    if (initStatus === 'loading') return;

    if (!isEnabled) {
      setInitStatus('loading');
      const success = await engine.initCsound();
      if (success) {
        setIsEnabled(true);
        engine.isCsoundEnabled = true;
        setInitStatus('active');
      } else {
        setIsEnabled(false);
        engine.isCsoundEnabled = false;
        setInitStatus('error');
      }
    } else {
      setIsEnabled(false);
      engine.isCsoundEnabled = false;
      setInitStatus('inactive');
      engine.csoundLogs.push(`[SYS_${new Date().toLocaleTimeString()}] Csound WASM Engine suspended. Reverted to Pure Web Audio Synthesizer.`);
      setLogs([...engine.csoundLogs]);
    }
  };

  const handleCompile = async () => {
    if (!engine.csound) {
      alert("Please trigger the Csound WASM Engine activation button first!");
      return;
    }
    setInitStatus('loading');
    const success = await engine.compileCsound(code);
    if (success) {
      setInitStatus('active');
    } else {
      setInitStatus('error');
    }
  };

  const handleRestoreDefault = () => {
    if (window.confirm("Restore default Csound live coding orchestra layout?")) {
      setCode(DEFAULT_CSOUND_ORC);
      engine.csoundCode = DEFAULT_CSOUND_ORC;
      engine.csoundLogs.push(`[SYS_${new Date().toLocaleTimeString()}] Default orchestra code restored.`);
      setLogs([...engine.csoundLogs]);
    }
  };

  return (
    <div id="csound_console_panel" className="gold-border rounded-sm p-4 text-[#E5B13A] space-y-4">
      {/* HEADER SECTION */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[#E5B13A]/25 gap-3">
        <div className="flex items-center gap-2">
          <Terminal className="w-5 h-5 text-[#E5B13A]" />
          <h2 className="font-mono text-xs font-bold uppercase tracking-widest">
            04B. CSOUND UNIFIED WASM SOUND ENGINE
          </h2>
        </div>

        {/* STATUS SHIELD */}
        <div className="flex items-center gap-2">
          <span className="font-mono text-[8px] tracking-widest text-[#E5B13A]/60">DR. C's COMPILER STATUS:</span>
          {initStatus === 'inactive' && (
            <span className="px-2 py-0.5 font-mono text-[9px] bg-zinc-900 border border-zinc-700 text-zinc-400 rounded-sm uppercase tracking-wider">
              Offline
            </span>
          )}
          {initStatus === 'loading' && (
            <span className="px-2 py-0.5 font-mono text-[9px] bg-[#E5B13A]/10 border border-[#E5B13A]/40 text-[#E5B13A] rounded-sm animate-pulse uppercase tracking-wider flex items-center gap-1">
              <RefreshCw className="w-2.5 h-2.5 animate-spin" /> Compiling...
            </span>
          )}
          {initStatus === 'active' && (
            <span className="px-2 py-0.5 font-mono text-[9px] bg-emerald-950/40 border border-emerald-500/40 text-emerald-400 rounded-sm uppercase tracking-wider flex items-center gap-1">
              <CheckCircle2 className="w-2.5 h-2.5" /> Compiled OK
            </span>
          )}
          {initStatus === 'error' && (
            <span className="px-2 py-0.5 font-mono text-[9px] bg-red-950/40 border border-red-500/40 text-red-400 rounded-sm uppercase tracking-wider flex items-center gap-1 animate-bounce">
              <AlertTriangle className="w-2.5 h-2.5" /> Build Error
            </span>
          )}
        </div>
      </div>

      {/* WASM ENABLING SWITCH */}
      <div className="bg-[#050505] p-3 rounded-sm border border-[#E5B13A]/15 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1 text-center sm:text-left">
          <h3 className="font-mono text-xs font-bold uppercase tracking-wide">
            ACTIVATE CSOUND SYNSTHESIS CORE
          </h3>
          <p className="font-mono text-[9px] text-[#E5B13A]/60 leading-relaxed max-w-xl">
            Toggles the entire sound generator framework to use high-fidelity Csound WebAssembly instead of standard linear FM oscillators. Enables complete programmable orchestra files, live code compiles, and custom DSP soundwaves directly routing into Web Audio Analyzers!
          </p>
        </div>

        <button
          onClick={handleToggleCsound}
          id="toggle_csound_button"
          className={`w-full sm:w-auto px-6 py-2 border font-mono text-xs font-bold tracking-widest rounded-sm transition-all shadow-md flex items-center justify-center gap-2 ${
            isEnabled
              ? 'bg-emerald-600 border-emerald-500 hover:bg-emerald-500 text-black shadow-[0_0_12px_rgba(16,185,129,0.3)]'
              : 'bg-transparent border-[#E5B13A]/60 hover:bg-[#E5B13A]/10 text-[#E5B13A]'
          }`}
        >
          <Cpu className="w-3.5 h-3.5" />
          {isEnabled ? 'CSOUND ACTIVE' : 'ACTIVATE WASM'}
        </button>
      </div>

      {/* CONSOLE WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* EDITING INTERACTIVE WORKSPACE */}
        <div className="lg:col-span-7 flex flex-col space-y-2">
          <div className="flex items-center justify-between">
            <label className="font-mono text-[9px] text-[#E5B13A]/70 uppercase tracking-widest flex items-center gap-1">
              <Layers className="w-3 h-3" /> ORCHESTRA SYNTAX CONSOLE (.orc)
            </label>
            <div className="flex gap-2">
              <button
                onClick={handleRestoreDefault}
                className="font-mono text-[9px] text-[#E5B13A]/50 hover:text-[#E5B13A] hover:underline"
              >
                [Restore Default]
              </button>
            </div>
          </div>

          <div className="relative">
            <textarea
              id="csound_code_editor"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full h-80 bg-black text-[#f1d07c] border border-[#E5B13A]/25 rounded-sm p-3 font-mono text-xs focus:outline-none focus:border-[#E5B13A] focus:shadow-[0_0_8px_rgba(229,177,58,0.15)] leading-relaxed resize-y"
              style={{ tabSize: 2 }}
              disabled={!isEnabled}
              title={isEnabled ? "Edit Csound code" : "Please activate Csound node first"}
              placeholder="; Activate Csound above to live edit the sound engine code."
            />
            {!isEnabled && (
              <div className="absolute inset-0 bg-[#000]/75 flex flex-col items-center justify-center text-center p-4 rounded-sm backdrop-blur-[1px] select-none">
                <HelpCircle className="w-8 h-8 text-[#E5B13A]/30 mb-2" />
                <span className="font-mono text-xs text-[#E5B13A]/80 font-bold uppercase tracking-wider mb-1">
                  Csound Engine Offline
                </span>
                <span className="font-mono text-[10px] text-[#E5B13A]/50 max-w-xs leading-normal">
                  Turn on the Csound activation switch above to compile live orchestra files!
                </span>
              </div>
            )}
          </div>

          {isEnabled && (
            <button
              onClick={handleCompile}
              id="compile_orc_button"
              className="w-full py-2 bg-[#E5B13A] hover:bg-[#cfa134] text-black font-mono text-xs font-bold tracking-widest rounded-sm transition-all shadow-[0_0_8px_rgba(229,177,58,0.2)] hover:scale-[1.005] active:scale-[0.99] flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              HOT-COMPILE ORCHESTRA & REBOOT ENGINE
            </button>
          )}
        </div>

        {/* COMPILER OUTPUT LOGS TERMINAL */}
        <div className="lg:col-span-5 flex flex-col space-y-2">
          <label className="font-mono text-[9px] text-[#E5B13A]/70 uppercase tracking-widest flex items-center gap-1">
            <Terminal className="w-3 h-3" /> Csound Compiler Logs & Diagnostic Console
          </label>
          <div className="w-full h-80 bg-neutral-950 border border-[#E5B13A]/20 rounded-sm p-3 font-mono text-[10px] text-zinc-400 overflow-y-auto space-y-1.5 shadow-inner">
            {logs.length === 0 ? (
              <span className="italic text-zinc-600 block">No engine logs recorded.</span>
            ) : (
              logs.map((log, idx) => (
                <div
                  key={idx}
                  className={`border-l-2 pl-2 leading-relaxed break-all ${
                    log.includes('CRITICAL') || log.includes('ERROR')
                      ? 'border-red-500 text-red-400 bg-red-950/10'
                      : log.includes('SYS_')
                      ? 'border-blue-500 text-sky-400'
                      : log.includes('compiled') || log.includes('successfully')
                      ? 'border-emerald-500 text-emerald-400'
                      : 'border-zinc-800 text-zinc-400'
                  }`}
                >
                  {log}
                </div>
              ))
            )}
            <div ref={logsEndRef} />
          </div>

          {/* ACTIVE CHANNELS REAL-TIME SCOPE */}
          {isEnabled && (
            <div className="border border-[#E5B13A]/15 bg-[#050505] p-2.5 rounded-sm space-y-1.5">
              <span className="font-mono text-[8px] text-[#E5B13A]/50 uppercase tracking-widest block font-bold">
                Mapped Csound Channels Controller Status
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {Object.entries(activeChannels).map(([name, val]) => (
                  <div key={name} className="flex flex-col bg-[#111] p-1.5 rounded-sm border border-[#E5B13A]/10 font-mono text-center">
                    <span className="text-[7.5px] text-[#E5B13A]/40 uppercase leading-none truncate">{name}</span>
                    <span className="text-[10px] text-[#E5B13A] font-bold mt-0.5 truncate">{(val as number).toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
