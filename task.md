# Task: second Pro Series layout (GT)

- Goal: Pro Series tops whose layer splits into chip, weight and base (for example Judgement Joker).
- Design (owner approved, 2026-12-05): new system `bprogt` "Burst: Pro Series GT" in generation `BurstPro`: GT Chip, Layer Weight (optional), Energy Layer Base, Forge Disc, Disc Frame (optional), Performance Tip. `bpro` unchanged, so saved Beyblades are unaffected.
- Not taken: adding the slots to `bpro`.
- Source: https://consumercare.hasbro.com/api/download/F2335_en-us ("Disc Frame" is our name for the second part of the two-part disc).
- Files: `src/domain/systems.ts`, `tests/domain/`.
- Done when: `npm test`, `npm run check`, `npm run build` pass.
- Executor: Claude
