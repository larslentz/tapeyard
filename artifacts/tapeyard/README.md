# Tapeyard

*Make new sound found.* Tapeyard turns your own recordings into something that sounds like a cassette pulled from a thrift-store bin. Everything runs in the browser: decoding, real-time preview, offline rendering and export. Audio never leaves the device.

The opening page is for choosing or dropping a file, with suggested uses, privacy information and keyboard tips below. A successful decode opens the studio controls; a cancelled picker or unsupported file leaves the loading page in place.

## Architecture

- **React + Vite**, single route `/` (`src/pages/studio.tsx`).
- **Audio** (`src/audio/`): `settings.ts` (Settings type, defaults, sanitizer, factory presets, module metadata), `engine.ts` (`TapeEngine`: AudioContext preview, AudioWorklet, OfflineAudioContext render), `export.ts` (24-bit WAV, 320 kbps MP3 via a lazily loaded encoder chunk), `modules/` (one file per DSP module), `tape-worklet.js`.
- **UI state** (`src/hooks/use-tape.ts`): owns the engine, transport, A/B, render/export. Long operations run through one `exclusive()` gate so loading, rendering and exporting can never overlap.
- **Presets** (`src/hooks/use-presets.ts`): factory presets are read-only; user presets live in `localStorage` (`tapeyard.presets.v1`) and can be saved, updated, renamed, deleted, imported and exported as JSON. Imports are always passed through `sanitizeSettings`.
- **J-card** (`src/lib/jcard.ts`): canvas renderer used for both preview and PNG download.
- **PWA**: `vite-plugin-pwa` precaches the app shell, bundled fonts (Figtree, Space Mono, Nothing You Could Do via Fontsource), the worklet and the MP3 encoder chunk, so it works offline after first load in a production build.

Signal order: input, stereo/crosstalk, saturation/compression, wow/flutter, response/azimuth, noise reduction, print-through, dub generations, hiss/mechanism/dropouts, side flip/start-stop, room and limiter.

## Controls

Top level: Age macro (0-100), tape type (I/II/IV), deck grade (boombox, mid-range, reference, portable), noise reduction (off/B/HX Pro), mix, output, seed with re-roll and lock. The Advanced panel is generated from `moduleDefinitions` in `src/audio/settings.ts`; every module has a bypass switch and every control has a tooltip. See that file for the exact parameter list, ranges and units.

| Module | Parameters |
| --- | --- |
| Stereo | Width 0–150%, mono sum, crosstalk 0–30% |
| Saturation | Record level −12…+18 dB (default +9), bias −6…+6 dB, compression 0–100% |
| Wow / flutter | Amount 0–100 (squared creative macro: nominal wow 0–3%, flutter 0–1% peak speed); wow 0.1–5.9 Hz, flutter 6–60 Hz, bounded drift and scrape |
| Tape response | Head bump 0–8 dB, high-frequency loss 0–100%, azimuth −6…+6 arcmin |
| Noise reduction | Off / B / C playback approximations, mismatch −3…+3 dB |
| Print-through | Level 0–100%, layer spacing 0.15–2 seconds |
| Dub generations | 1–3 total cassette passes |
| Hiss / asperity | Hiss −80…−20 dB, asperity rumble 0–100% |
| Damage | Dropouts 0–20/min (default 2), worn tape and chewed tape 0–100% |
| Mechanism | Motor hum and transport rumble 0–100%, start/end click level 0–1 |
| Transport | Start slide, stop slide, side flip, side-change silence 1–6 seconds |
| Room / safety | Room reflections 0–30%, limiter on/off; final hard ceiling always active |
| Output | Wet/dry 0–100%, output −24…+24 dB |

Tape type changes saturation, treble response and noise. Deck grade independently changes motor stability and response. Age scales effect intensity, not modulation frequencies, side-change length or copy count. Noise reduction and worn-tape effects are creative approximations, not physical tape restoration tools. Real sticky-shed binder breakdown predominantly affects reel-to-reel and videotape, not blank consumer cassettes.

Keyboard: Space play/pause, A toggle A/B, L loop, Left/Right seek 5 s, Home back to start. Shortcuts are ignored while typing or inside dialogs.

All factory presets use the calibrated Wow / Flutter Amount macro and show the effective physical component peaks after Age/deck scaling. Saved/imported old presets are updated in place to the new parameters; old sounds are deliberately not preserved. Preset files export as version 2, and old files remain importable. See [the wow/flutter audit](docs/wow-flutter-audit.md) for exact mappings, retuning, migration, measurements and listening-test limitations.

## Approximations and honest notes

- **Noise reduction & HX Pro**: B-type is a non-licensed playback-filter approximation of cassette companding, and HX Pro is a non-licensed approximation of record-only dynamic-bias high-frequency headroom extension (no hiss reduction or playback decoding). Neither is an emulation of any trademarked system.
- **Radio-Recorded Mixtape** builds its bleed and print-through only from the uploaded track itself. No broadcast audio is bundled.
- **Sample rate**: files are decoded into a 44.1 kHz context, so the sample rate shown is the decoded rate.
- **A/B monitoring** is level-matched live by RMS (limited to +/-12 dB). It is not LUFS and does not affect exports.
- **Seeds**: full exports with the same seed and settings repeat exactly. Seeking during preview restarts module state, so preview after a seek is not sample-identical to the export.
- **Processed waveform** is only drawn when you press Render; it is marked stale when settings change.
- **Formats** depend on the browser decoder; AIFF and some FLAC/M4A variants may need conversion to WAV. Input is capped at 15 minutes / 350 MB.
- **Offline use** applies to the production build after an initial online visit finishes installing the service worker. The development preview does not run a service worker. Select your audio again each session; audio is never cached.
- **Memory**: drawing the processed waveform retains a second full audio buffer. Long tracks and offline exports need substantial browser memory; shorten a track if a mobile browser cannot render it.
- **MP3** uses `@breezystack/lamejs` (LGPL-3.0). Retain the encoder's license notices when redistributing.
- **Reproducibility**: fixed-seed full exports are deterministic within the same browser implementation; output is not guaranteed bit-identical across browsers.

## Adding a module

1. Create `src/audio/modules/<name>.ts` implementing the common interface (input node, output node, params, bypass, serialize/deserialize).
2. Add an entry to `moduleDefinitions` in `settings.ts` with `id`, `name`, `description` and `controls` (`key, label, min, max, step, unit, tip`), plus defaults.
3. Wire it into the chain in `engine.ts` at the right point in the signal order.
4. For audio-thread effects, implement the processor branch in `tape-worklet.js`. The adapter extends `WorkletModule`, which provides live updates, click-reduced bypass, serialization and disposal. Avoid allocating memory in per-sample loops.

The UI picks it up automatically: the Advanced panel renders a card with a bypass switch and one fader per control.
