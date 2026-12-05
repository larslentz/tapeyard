import type { Settings } from './settings';

/** Mirrored in the standalone worklet; calibration tests enforce parity. */
export function motionDepths(settings: Settings) {
  const p = settings.modules.motion.params;
  const x = Math.max(0, Math.min(100, p.amount ?? 65)) / 100;
  const ageScale = settings.age / 100;
  const deckScale = { reference: .3, mid: .7, boombox: 1.1, portable: 1.6 }[settings.deck] / 1.6;
  const scale = ageScale * deckScale;
  return {
    wowPercent: 3 * x * x * scale,
    flutterPercent: x * x * scale,
    ageScale, deckScale,
  };
}

