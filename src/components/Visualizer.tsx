/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { FMEngine } from '../audio/audioEngine';
import { SynthPreset } from '../types';
import { Maximize2, Minimize2, Sparkles, Activity, Layers } from 'lucide-react';

interface VisualizerProps {
  engine: FMEngine;
  params: SynthPreset;
}

interface Particle {
  angle: number;
  radius: number;
  speed: number;
  size: number;
  hue: number;
  opacity: number;
}

export default function Visualizer({ engine, params }: VisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [currentMode, setCurrentMode] = useState<'spiral' | '3d_spectrogram' | 'both'>('both');

  // Spiral Particles array
  const particlesRef = useRef<Particle[]>([]);
  // 3D Spectrogram history buffer (stores downsampled frequency slices)
  const historyRef = useRef<number[][]>([]);
  const maxHistorySlices = 40;

  useEffect(() => {
    // Sync local visual mode state with params
    setCurrentMode(params.visualMode);
  }, [params.visualMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let animFrameId: number;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Resize observer to handle responsive layout sizing
    const handleResize = () => {
      const parent = canvas.parentElement;
      if (parent) {
        canvas.width = parent.clientWidth;
        canvas.height = isExpanded ? 450 : 250;
      }
    };
    handleResize();

    const resizeObserver = new ResizeObserver(() => {
      handleResize();
    });
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    // Audio frequency analyzers mapping lists
    let bufferLength = 0;
    let dataArray = new Uint8Array(0);
    let timeArray = new Uint8Array(0);

    // Initial spiral particles fill
    const maxParticles = 150;
    particlesRef.current = Array.from({ length: maxParticles }, () => createSpiralParticle());

    function createSpiralParticle(): Particle {
      const phi = 1.618033988749895;
      return {
        angle: Math.random() * Math.PI * 2,
        radius: 5 + Math.random() * 40,
        speed: (0.1 + Math.random() * 0.8) * params.particleSpeed,
        size: (1 + Math.random() * 3) * params.particleScale,
        hue: 40 + Math.random() * 20, // golden yellow hues (goldenrod vibe)
        opacity: 0.3 + Math.random() * 0.7,
      };
    }

    const renderLoop = () => {
      animFrameId = requestAnimationFrame(renderLoop);

      const width = canvas.width;
      const height = canvas.height;

      // Ensure analyzers have buffer data
      if (engine.ctx && engine.analyserNode) {
        bufferLength = engine.analyserNode.frequencyBinCount;
        if (dataArray.length !== bufferLength) {
          dataArray = new Uint8Array(bufferLength);
          timeArray = new Uint8Array(bufferLength);
        }
        engine.analyserNode.getByteFrequencyData(dataArray);
        engine.analyserNode.getByteTimeDomainData(timeArray);
      } else {
        // Fallback flat arrays if synthesizer is idle
        bufferLength = 256;
        dataArray = new Uint8Array(bufferLength).fill(0);
        timeArray = new Uint8Array(bufferLength).fill(128);
      }

      // 1. CLEAR CANVAS with custom trailing decay background opacity
      const opacity = 1.0 - params.trailLength; // 0.05 to 0.95 mapping
      ctx.fillStyle = `rgba(10, 10, 10, ${opacity})`;
      ctx.fillRect(0, 0, width, height);

      // Extract general audio amplitude indicators
      let sumFreq = 0;
      for (let i = 0; i < bufferLength; i++) {
        sumFreq += dataArray[i];
      }
      const avgAmp = sumFreq / bufferLength / 255.0; // 0.0 to 1.0

      // DRAW SECTIONS BASED ON MODE SELECTED
      if (currentMode === 'spiral' || currentMode === 'both') {
        drawGoldenSpiralParticles(ctx, width, height, dataArray, avgAmp);
      }

      if (currentMode === '3d_spectrogram' || currentMode === 'both') {
        recordAndDraw3DSpectrogram(ctx, width, height, dataArray, currentMode === 'both');
      }

      // ALWAYS DRAW THE TRADITIONAL FFT & TIME-DOMAIN BARS AT THE SIDES
      drawFftAndWaveformBars(ctx, width, height, dataArray, timeArray);
    };

    // --- GOLDEN SPIRAL DRAW ENGINE ---
    const drawGoldenSpiralParticles = (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      freqData: Uint8Array,
      avgAmp: number
    ) => {
      const cx = w * 0.5;
      const cy = h * 0.5;
      const phi = 1.618033988749895; // Fibonacci Ratio

      // Draw mathematical guide spiral in fine gold lines
      ctx.strokeStyle = `rgba(217, 119, 6, ${0.05 * params.colorIntensity})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      
      let spiralAngle = 0;
      let spiralRadius = 5;
      ctx.moveTo(cx, cy);

      const maxRadius = Math.max(w, h) * 0.6;
      while (spiralRadius < maxRadius) {
        spiralAngle += 0.1;
        // Golden Ratio spiral formula based on Fibonacci growth constant
        spiralRadius = 5 * Math.pow(phi, (spiralAngle * 2) / Math.PI / 4);
        const x = cx + Math.cos(spiralAngle + Date.now() * 0.0001) * spiralRadius;
        const y = cy + Math.sin(spiralAngle + Date.now() * 0.0001) * spiralRadius;
        ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Dynamic variables updated by Audio intensity
      const ampMod = 1.0 + avgAmp * 15 * params.particleScale;
      const speedMod = 1.0 + avgAmp * 5 * params.particleSpeed;

      // Render/Animate each particle along logarithmic steps
      particlesRef.current.forEach((p, idx) => {
        // Grow angle based on logarithmic step
        p.angle += 0.002 * p.speed * speedMod;
        
        // Radius increases exponentially as function of angle & golden ratio
        const b = 0.3063489; // Golden spiral pitch offset
        p.radius = 5 * Math.exp(b * (p.angle * 0.2));

        // Retrieve specific audio frequency slice tied to particle index
        const freqIndex = Math.floor((idx / particlesRef.current.length) * (freqData.length * 0.5));
        const audioAmp = (freqData[freqIndex] || 0) / 255.0;

        // Coordinates derived from spiral equation
        const x = cx + Math.cos(p.angle) * p.radius * (1.0 + audioAmp * 0.4);
        const y = cy + Math.sin(p.angle) * p.radius * (1.0 + audioAmp * 0.4);

        // Particle dimensions and brightness swell on sound pulses
        const size = p.size * (1.0 + audioAmp * 2.5) * ampMod;
        const hue = (p.hue + audioAmp * 120 * params.colorIntensity) % 360;

        // Draw particle glow
        ctx.shadowBlur = size * 2;
        ctx.shadowColor = `hsla(${hue}, 85%, 55%, ${p.opacity})`;

        ctx.fillStyle = `hsla(${hue}, 90%, 65%, ${p.opacity * (0.3 + audioAmp * 0.7)})`;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1, size), 0, Math.PI * 2);
        ctx.fill();

        // Reset shadow to default
        ctx.shadowBlur = 0;

        // Recycle particles that travel beyond boundaries
        const boundary = Math.max(w, h) * 0.7;
        if (p.radius > boundary || x < 0 || x > w || y < 0 || y > h) {
          p.angle = Math.random() * Math.PI;
          p.radius = 5 + Math.random() * 5;
          p.speed = (0.2 + Math.random() * 0.8) * params.particleSpeed;
          p.opacity = 0.2 + Math.random() * 0.8;
        }
      });
    };

    // --- 3D SPECTROGRAM WATERFALL DRAW ENGINE ---
    // Plots sound frequencies retrospectively across simulated 3D terrain ridges
    const recordAndDraw3DSpectrogram = (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      freqData: Uint8Array,
      isCombinedMode: boolean
    ) => {
      // 1. DOWNSAMPLE frequency spectrum to optimized bucket count (avoid canvas lag!)
      const numBuckets = 32;
      const bucketSize = Math.floor(freqData.length * 0.4 / numBuckets);
      const currentSlice: number[] = [];

      for (let b = 0; b < numBuckets; b++) {
        let max = 0;
        const start = b * bucketSize;
        for (let j = start; j < start + bucketSize; j++) {
          if (freqData[j] > max) max = freqData[j];
        }
        currentSlice.push(max);
      }

      // Add slice to running rolling history
      historyRef.current.unshift(currentSlice);
      if (historyRef.current.length > maxHistorySlices) {
        historyRef.current.pop();
      }

      const history = historyRef.current;
      const count = history.length;
      if (count === 0) return;

      // Adjust boundaries for mixed / standalone modes
      const yBaseRatio = isCombinedMode ? 0.75 : 0.65;
      const scaleFactor = isCombinedMode ? 0.6 : 0.8;

      ctx.lineWidth = 1;

      // Draw grid lines from back (oldest) to front (newest) to model correct 3D occlusion
      for (let s = count - 1; s >= 0; s--) {
        const slice = history[s];
        
        // Calculate perspective scaling & visual center of older layers
        const depthPercent = s / maxHistorySlices; // 0 (front, large) to 1 (back, small)
        const sizeScale = (1.0 - depthPercent * 0.7) * scaleFactor;
        const width = w * 0.9 * sizeScale;
        const xStart = w * 0.5 - width * 0.5;
        
        // Recede back elements up the screen
        const yOffset = h * yBaseRatio - depthPercent * (h * 0.4);

        ctx.beginPath();
        
        // Color mapping fades to dark amber/charcoal in distance representing space depth
        const depthAlpha = (1.0 - depthPercent) * 0.8;
        const hue = (35 + depthPercent * 40) % 360; // shifting yellows to warm oranges/goldenrods
        ctx.strokeStyle = `hsla(${hue}, 80%, 55%, ${depthAlpha})`;
        ctx.fillStyle = `rgba(12, 12, 12, ${0.4 * (1.0 - depthPercent)})`; // terrain solid color masking

        for (let i = 0; i < numBuckets; i++) {
          const valFraction = slice[i] / 255.0;
          const peakHeight = valFraction * 90 * sizeScale * params.colorIntensity;

          const px = xStart + (i / (numBuckets - 1)) * width;
          const py = yOffset - peakHeight;

          if (i === 0) {
            ctx.moveTo(px, py);
          } else {
            ctx.lineTo(px, py);
          }
        }

        // Close path at base borders to create solid masked terrain
        const pxStart = xStart;
        const pxEnd = xStart + width;
        ctx.lineTo(pxEnd, yOffset);
        ctx.lineTo(pxStart, yOffset);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    };

    // --- STANDARD ANALYZERS (FFT BARS & OSCILLOSCOPE TIME DOMAIN) ---
    const drawFftAndWaveformBars = (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      freqData: Uint8Array,
      timeData: Uint8Array
    ) => {
      // Draw FFT bars in the left corner
      const barCount = 16;
      const barWidth = 4;
      const spacing = 2;
      const startX = 15;
      const startY = h - 15;

      ctx.fillStyle = 'rgba(217, 119, 6, 0.6)'; // amber-600 gold color
      for (let i = 0; i < barCount; i++) {
        // sample from lower index bins where energy sits
        const audioVal = freqData[i * 4] || 0;
        const barHeight = (audioVal / 255) * 45;
        ctx.fillRect(startX + i * (barWidth + spacing), startY - barHeight, barWidth, barHeight);
      }

      // Draw Scope Waveform lines in the right corner
      const scopeWidth = 100;
      const scopeStartX = w - 115;
      const scopeCenterY = h - 35;
      const step = Math.floor(timeData.length / scopeWidth);

      ctx.strokeStyle = 'rgba(217, 119, 6, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();

      for (let i = 0; i < scopeWidth; i++) {
        const audioVal = timeData[i * step] || 128;
        const valFraction = (audioVal - 128) / 128.0; // -1 to +1
        const x = scopeStartX + i;
        const y = scopeCenterY + valFraction * 20;

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();

      // Label Indicators
      ctx.fillStyle = 'rgba(120, 113, 108, 0.5)'; // text-stone-500
      ctx.font = '8px monospace';
      ctx.fillText('FFT_SPECTRUM', startX, startY + 10);
      ctx.fillText('TIME_WAVE', scopeStartX, startY + 10);
    };

    // Begin Animation Loop
    animFrameId = requestAnimationFrame(renderLoop);

    // Cleanup Loop on unmount
    return () => {
      cancelAnimationFrame(animFrameId);
      resizeObserver.disconnect();
    };
  }, [engine, params, currentMode, isExpanded]);

  return (
    <div className={`relative flex flex-col bg-[#050505] gold-border rounded-sm transition-all duration-300 ${isExpanded ? 'h-auto shadow-[0_0_15px_rgba(229,177,58,0.1)]' : 'h-auto'}`}>
      
      {/* Header controls for Visual Panel */}
      <div className="flex items-center justify-between border-b border-[#E5B13A]/25 px-4 py-2 bg-[#E5B13A]/5">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold text-[#E5B13A] tracking-wider">01. SPECTRO_CANVAS_RENDERER</span>
        </div>

        <div className="flex items-center gap-3">
          {/* Visual Mode Toggle buttons */}
          <div className="flex bg-[#050505] rounded-sm p-0.5 border border-[#E5B13A]/20">
            <button
              onClick={() => setCurrentMode('spiral')}
              className={`px-2 py-0.5 rounded-sm text-[10px] font-mono transition-all ${
                currentMode === 'spiral' 
                ? 'bg-[#E5B13A] text-black font-bold' 
                : 'text-[#E5B13A]/60 hover:text-[#E5B13A]'
              }`}
              title="Golden Spiral Particles Mode"
            >
              SPIRAL
            </button>
            <button
              onClick={() => setCurrentMode('3d_spectrogram')}
              className={`px-2 py-0.5 rounded-sm text-[10px] font-mono transition-all ${
                currentMode === '3d_spectrogram' 
                ? 'bg-[#E5B13A] text-black font-bold' 
                : 'text-[#E5B13A]/60 hover:text-[#E5B13A]'
              }`}
              title="3D Spectrogram Waterfall Mode"
            >
              3D_GRID
            </button>
            <button
              onClick={() => setCurrentMode('both')}
              className={`px-2 py-0.5 rounded-sm text-[10px] font-mono transition-all ${
                currentMode === 'both' 
                ? 'bg-[#E5B13A] text-black font-bold' 
                : 'text-[#E5B13A]/60 hover:text-[#E5B13A]'
              }`}
              title="Combined Dual Render Mode"
            >
              DUAL
            </button>
          </div>

          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1 rounded-sm hover:bg-[#E5B13A]/10 text-[#E5B13A]/60 hover:text-[#E5B13A] transition-colors"
            title={isExpanded ? "Collapse Visual Panel" : "Expand Visual Panel"}
          >
            {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Main Canvas Node */}
      <div className="relative w-full overflow-hidden bg-[#050505] flex items-center justify-center">
        <canvas
          ref={canvasRef}
          className="block cursor-crosshair transition-all"
          style={{ width: '100%', height: isExpanded ? '450px' : '250px' }}
        />
        
        {/* Fibonacci Ambient branding badge overlay */}
        <div className="absolute top-2 left-3 pointer-events-none opacity-35 select-none font-mono text-[9px] text-[#E5B13A] tracking-widest leading-none">
          SYSTEM_STATE: DAMPED_OSC<br/>
          R_GROWTH: e^(b*θ) [φ=1.618]
        </div>
      </div>
    </div>
  );
}
