# Ode to Professors — DR. C FM Explorer

A browser-based two-operator FM synthesizer that locks its pitches to Fibonacci intervals, draws its sound as a golden-spiral particle field, and can swap its entire audio engine for a live-coded Csound orchestra — no plugins, no server, no API keys.

## Why these three

Built as a small tribute to three teachers of how music works:

- **Richard Boulanger** — Berklee professor and the great champion of [Csound](https://csound.com/). The console panel here runs real Csound compiled to WebAssembly, hot-compiling `.orc` orchestra code in the browser while the UI sliders stay live on control channels.
- **Susan Rogers** — Berklee professor of music cognition, and before that Prince's staff engineer through the *Purple Rain* years. This synth is built for the kind of listening she teaches: park on a preset, move one slider, notice what your ear does with the difference.
- **Daniel Levitin** — cognitive neuroscientist and author of *This Is Your Brain on Music*. The Fibonacci tuning constraint is a standing question asked in his spirit: why do certain interval sets feel the way they do?

None of them were involved in this project; the debt runs one direction.

## What it does

- **Two-operator FM engine** on the Web Audio API: carrier + modulator sine pair, full ADSR on both operators, a modulator pitch envelope, global LFO, and polyphony with voice stealing.
- **Fibonacci scale mode**: playable pitches are quantized to semitone distances (mod 12) drawn from the Fibonacci sequence — `[0, 1, 2, 3, 5, 8, 10]`. Chromatic, major, minor, and pentatonic modes are in there too.
- **Csound WASM engine** (`@csound/browser`): flip one switch and the synth's voice becomes a live-editable Csound orchestra, with compile logs streaming to an on-screen terminal.
- **Master FX chain** built from raw nodes: feedback delay, chorus, convolution reverb with a programmatically generated impulse response, an auto-panner with a golden-ratio phase mode, and a brickwall limiter.
- **Arpeggiator** (up / down / up-down / random / chord) scheduled with lookahead on the Web Audio clock.
- **Phrase mode**: generates scale-quantized eight-note melodies in sections, with silence intervals between phrases.
- **Ghost mode**: an automated performer that drifts or jumps whichever sliders you allow, at a rate you set — the patch keeps playing itself.
- **Visualizer**: golden-spiral particle field and a scrolling 3D spectrogram, both fed by the analyser node.
- **Presets**: five Fibonacci-flavored factory patches (*Golden ratio bell*, *Nautilus Organ*, *Phyllotaxis Keys*, *Spiral Drone*, *Fibonacci Brass*), plus save / delete / randomize with per-section locks. User patches persist in `localStorage`.

Play from the on-screen keyboard or your computer keyboard: `A`–`J` for white keys, `W E T Y U` for black.

## Run it

Prerequisite: Node.js.

```bash
npm install
npm run dev
```

Open http://localhost:3000 and hit START. Everything runs client-side — no API keys or environment variables are required. (The `GEMINI_API_KEY` entry in `.env.example` is scaffolding from the AI Studio template this project began as; the code never calls Gemini.)

`npm run build` emits a static bundle to `dist/`.

---

Built by [Dennison Blackett](https://github.com/BluesPrince), saxophonist. Main project: [THIRI](https://thiri.ai), a deterministic music-theory engine, and its MCP server [thiri-mcp](https://github.com/BluesPrince/thiri-mcp).
