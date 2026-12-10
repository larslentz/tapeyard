# Tapeyard

Make new sound found. A local-only cassette audio-aging studio.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/tapeyard run dev` — Tapeyard frontend, started through its managed workflow
- Tapeyard itself needs no database, API keys, accounts, or backend.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/tapeyard/README.md` — architecture, controls, module extension guide and limitations
- `artifacts/tapeyard/src/audio/` — seeded Web Audio DSP, real-time/offline engine and export encoders
- `artifacts/tapeyard/src/pages/studio.tsx` — main studio

## Architecture decisions

- Backbin is a reference only. Tapeyard is a separate product; never modify Backbin for Tapeyard work.
- Uploaded audio must never leave the user's device. Local preset storage must not contain audio.
- Processed waveforms render on demand rather than automatically on upload or each slider edit, to avoid unexpected expensive processing.

## Product

_Describe the high-level user-facing capabilities of this app once they exist._

## User preferences

- Update Tapeyard by editing in Replit and pushing to its connected GitHub repository. GitHub Actions should automatically publish Pages on pushes to `main`; no manual publish action is required for normal updates.
- The opening page loads audio via file selection/drop or the supplied Pastoral Breakbeat sample session, with Suggested uses, Private by design, and Keys and tips below. Studio controls appear only after audio successfully loads.
- The supplied Pastoral Breakbeat MP3 is the explicitly public sample for “Try a sample session.” Bundle only this sample; users' own audio must remain local.
- Keep the opening-page sample credit small and muted, wrapping near the combined width of the two buttons rather than spanning the full hero column.
- Keep Tapeyard's cassette illustration and its own cassette-focused wording. Backbin is a layout reference only: do not copy its record imagery, crate/price labels or dollar-bin headline.
- Both pages share the Backbin-inspired header lockup sized to match Backbin's top bar: a 69×46px miniature cassette icon matching the deck cassette (cream label, orange/teal stripes, spoked cream reels) on the left, a slightly tilted speckled cream sticker with 27px all-caps Figtree 900 TAPEYARD (no orange/green stripes), “by Lars Lentz” (13px) to its right, “Make new sound old.” (13px mono) below, and vertically centered Local only / Last updated indicators (11px) on the right. Use Nothing You Could Do for handwritten elements elsewhere.
- The studio's cassette modules use the headings “Signal Chain” and “The back room,” with compact two-column cards and independently expandable controls. Backbin is only a layout guide; retain Tapeyard's cassette effects.
- Section headings have no numeric prefixes (for example, “Deck,” not “01 Deck”). Keep actual audio values and specifications intact.

## Gotchas

_Populate as you build — sharp edges, "always run X before Y" rules._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
