---
name: Cassette modulation contract
description: User requirements for calibrated motion, honest verification, and retuning existing presets.
---

Physical wow/flutter percentages must mean unweighted peak playback-speed deviation. A combined creative strength control must not masquerade as a calibrated percentage; do not call these measurements WRMS or DIN.

**Why:** The user could not hear earlier changes even with valid monitoring and effect settings, then supplied a specific calibration contract. Detecting different output samples was insufficient; heuristic gain increases did not resolve the request.

**How to apply:** Verify measured tone/read-head frequency excursions and rate independence, as well as the UI-to-processor path. Keep Age/deck scaling explicit, and distinguish automated audio checks from actual listening.

Do not reintroduce a legacy-sound mode for the wow/flutter redesign. Update factory and saved presets to the new parameters rather than retaining their old sound.

**Why:** The user explicitly said, “Don't preserve old presets. Update them with the new parameters.”

**How to apply:** Migrate existing records in place and keep unrelated settings and preset identity intact. The audit report in the app documents the current mapping and test limitations.
