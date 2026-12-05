# Task: Beyblade Burst Pro Series support

- Goal: built-in system for Hasbro's Burst Pro Series.
- Design (owner approved "five slots", 2026-12-05): system `bpro`, own generation `BurstPro` ("Burst Pro Series"); slots Energy Layer, Layer Ring (optional), Forge Disc, Disc Frame (optional), Performance Tip. "Layer Ring" and "Disc Frame" are our names; Hasbro's sheets say "two-part".
- Alternative not taken: three slots, two-part pieces tracked as one.
- Sources: https://consumercare.hasbro.com/api/download/F2328_en-us , https://consumercare.hasbro.com/api/download/F4554_en-us
- Files: `src/domain/systems.ts`, `SystemForm.tsx` hint, `README.md`, `tests/domain/`.
- Done when: `npm test`, `npm run check`, `npm run build` pass; pull request open.
- Executor: Claude
