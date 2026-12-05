# Wow/flutter audit and calibration

## Old meaning and errors

The old `depth` control, displayed as 0–1%, was an **uncalibrated combined strength**, not one unweighted peak playback-speed deviation. Dividing by 100 was correct, but the most recent implementation then multiplied by `sqrt(Age / 100)` and deck factors 0.3/0.7/1.1/1.6, with separate wow/flutter weights 0.7/0.5. Drift and a cross-coupled scrape term added further deviations.

For example, at depth 0.20%, Age 58%, and a boombox, the principal components were approximately 0.1173% wow and 0.0838% flutter, before those extra terms. The displayed 0.20% was not the peak of either component or a defined combined peak.

The steady sinusoidal terms already divided delay excursion by angular frequency; there was no missing percent-to-fraction conversion. However, smoothing amplitude while its denominator changed with rate could introduce transient deviations. Scrape cross-coupling did not have a simple rate-independent calibration. Earlier live-control tests only proved that samples changed; that was not a physical calibration or a listening test.

A graph-start timing gap could also leave a live edit unapplied when it arrived during asynchronous worklet initialization. The completed graph now receives the latest live settings; a delayed-initialization test exercises this case.

## Final controls and mapping

The existing single combined-control layout is retained:

- **Wow / Flutter Amount:** 0–100, default 65, step 0.1, **no percent unit**.
- **Wow rate:** 0.1–5.9 Hz, unchanged.
- **Flutter rate:** 6–60 Hz, unchanged.
- Slow drift and scrape remain relative 0–100 contribution controls.

For `x = Amount / 100`:

```
nominal wow peak (%)     = 3 × x²
nominal flutter peak (%) = 1 × x²
age factor              = Age / 100
deck factor             = {reference: 0.1875, mid: 0.4375,
                           boombox: 0.6875, portable: 1}
effective component     = nominal component × age factor × deck factor
```

The UI displays the effective wow and flutter peak percentages and both scaling factors. These physical percentages are **unweighted peak playback-speed deviations**, not WRMS or DIN values. They describe individual components; their peaks need not coincide.

With Age 100% and a portable deck, the squared mapping allows wow values 0.05%, 0.10%, and 0.25% at Amount positions approximately 12.910, 18.257, and 28.868. Full precision is retained in settings; slider movement is 0.1 Amount units. There was no exact numeric-entry editor to preserve.

No extra “Extreme” range was added. This app has no separate physical wow slider, persisted project format beyond presets, or automation subsystem.

## DSP definition and bounds

The calibrated renderer integrates **read-head speed directly**:

```
fractional speed contribution = depth_percent / 100 × sin(phase)
delay[n] = delay[n-1] - combined_speed_deviation[n] / sample_rate
```

Thus a 1% component produces approximately 0.99×–1.01× read speed, independently of its steady-state rate. Phase is integrated continuously; targets are smoothed with a 20 ms exponential response. Rate changes do not rebuild the graph or jump the read head.

For a stable sinusoid, the corresponding delay excursion is `depth_percent / 100 / (2π × rate)`. Measurements verified the supplied 1% examples:

| Rate | Measured delay excursion |
|---|---:|
| 1 Hz | 1.591549 ms |
| 10 Hz | 0.159155 ms |

Additional modulation is explicitly bounded:

- Drift peak ≤ `wow_peak × 0.1 × drift_control / 100`. Two seeded-phase speed oscillators at 0.05 and 0.11 Hz are weighted 0.6 and 0.4. This is bounded quasi-periodic wander, not an unbounded random walk.
- Scrape peak ≤ `flutter_peak × 0.1 × scrape_control / 100`, at 83 Hz.
- Contributions sum linearly; there is no hidden normalization or hard clipping. The absolute combined bound at all maxima is 3% + 1% + 0.3% + 0.1% = **4.4%** before any lower Age/deck factor.
- Both channels share the same read-head trajectory.
- The calibrated path reserves a nominal 75 ms delay for slow, deep motion instead of the old 15 ms baseline. This latency difference and the new component balance are intentional changes to the updated sound. Existing fixed-length export/tail handling is otherwise unchanged.
- A 262,144-sample ring buffer and smooth directional boundary guard protect pathological sustained control automation. The guard can attenuate modulation near a buffer boundary; it was inactive in the tested normal full-range sweeps. Supported steady-state settings do not clip the trajectory.
- Rates below their supported minima disable the corresponding oscillator in the low-level DSP, avoiding singular near-zero excursions. The UI/sanitizer still enforce their documented positive ranges.

## Presets updated to the new parameters

The user explicitly requested **not** to preserve old preset sounds. There is no legacy renderer, compatibility switch, old-sound preset copy, or opt-in conversion step. All presets use `motionVersion: 2` and the calibrated mapping.

Factory Amount settings were retuned while leaving their names and other modules intact:

| Preset | Amount |
|---|---:|
| Boombox Dub 1985 | 65 |
| Pocket Player Mixtape | 75 |
| Car Deck, Chewed | 80 |
| Chrome-Tape Demo | 35 |
| Basement 4-Track | 70 |
| Thrift-Store Find, Sticky and Worn | 90 |
| Radio-Recorded Mixtape | 60 |
| Barely Played Clean Tape | 20 |

Saved/imported old presets are automatically updated using:

```
new Amount = min(100, 65 × sqrt(old depth / 0.20))
```

Old zero stays zero; old 0.20 becomes Amount 65. This deliberately retunes strength rather than treating the old 0–1 position as the new 0–100 position or claiming identical sound. Old `depth` is removed; unrelated settings, names and IDs remain. The current settings format is idempotent on subsequent loads. This mapping is independent of Age/deck; their explicit new scaling is then applied normally.

The existing storage key remains `tapeyard.presets.v1` to update the existing collection in place, not create a second list. The preset hook rewrites migrated records on load. Save, overwrite and export also canonicalize settings. Unsupported settings/file versions are rejected rather than overwritten.

Preset JSON exports use envelope version 2. Imports still accept version 1 envelopes, arrays, single presets and bare settings, and upgrade them immediately. Do not use new version 2 files with older application builds. Differences in motion strength, balance, drift/scrape definition and latency are intentional.

## Verification and limitations

Final result: **29 automated tests passed**. The TypeScript check, GitHub Pages production build, build/privacy/offline-asset validation, and whitespace check also passed.

Automated checks executed against the actual worklet source in a Node VM:

- 0.1%, 1%, 3% isolated 1 Hz wow at 44.1 and 48 kHz, measured using both actual read-head differences and rendered 997 Hz tone zero crossings after startup.
- Read-speed ranges matched 0.999–1.001, 0.99–1.01, and 0.97–1.03 respectively. Rendered-tone extrema were within the test's 2.5% tolerance of the requested *deviation*, not 2.5% of nominal pitch.
- Rate independence across wow 0.1/3/5.9 Hz and flutter 6/10/60 Hz; fast flutter was checked by read-head trajectory rather than a short-window pitch tracker.
- Zero amount, zero/near-zero rates, Age zero, bounded full-scale combinations, coherent stereo, deterministic seeds, live seed changes, smooth live amount/rate changes, and adversarial automation.
- Sine, synthesized sustained piano-like partials, and ambient-pad signals were checked for finite samples, bounded levels and sample discontinuities. Silence stayed silent.
- UI/worklet formula parity across every deck, Age endpoints/intermediate values, and subtle Amount settings.
- Actual engine construction with mocked Web Audio contexts verified identical preview/export settings, the same worklet URL, source-relative clocks and live messages without graph rebuild.
- Actual worklet renders with equivalent preview preroll versus offline timing agreed within RMS error 0.000001. This checks the motion stage; unrelated stages and arbitrary seeks retain their existing documented behavior.
- In-place saved-preset updates, old/new import/export round trips, factory retuning, idempotent migration, unrelated-setting retention and version rejection.
- Existing live-preset and transport-click regressions.

These are **mathematical/code checks and automated audio measurements**. No human listening session, real browser/hardware playback test, or browser `OfflineAudioContext` rendering session was performed. A real acoustic piano recording was not auditioned. Do not interpret the synthetic-signal stability checks as listening tests.

Commands:

```
node --test scripts/test-motion-calibration.mjs scripts/test-motion-presets-and-engine.mjs \
  scripts/test-live-motion.mjs scripts/test-live-presets.mjs scripts/test-transport-clicks.mjs
pnpm --filter @workspace/tapeyard run typecheck
BASE_PATH=/tapeyard/ NODE_ENV=production pnpm --filter @workspace/tapeyard run build
BASE_PATH=/tapeyard/ node scripts/verify-pages-build.mjs
```

Run `node` commands from the Tapeyard artifact directory; run `pnpm --filter` commands from the workspace root.

## Files changed

- `src/audio/settings.ts` — ranges, defaults, factory retuning and automatic migration.
- `src/audio/motion.ts` — UI mapping.
- `src/audio/tape-worklet.js` — calibrated speed integrator.
- `src/audio/modules/motion.ts`, `src/audio/engine.ts` — source-relative preview/export clocks.
- `src/components/tape/modules-panel.tsx` — Amount and physical readout.
- `src/hooks/use-presets.ts` — in-place updates and versioned preset files.
- `scripts/test-motion-calibration.mjs`, `scripts/test-motion-presets-and-engine.mjs` — measurements and compatibility coverage.
- `scripts/lib/motion-harness.mjs` — actual-source audio harness.
- `scripts/test-live-motion.mjs` — new Amount semantics in existing regressions.
- `README.md`, this report — mapping, migration and verification documentation.
