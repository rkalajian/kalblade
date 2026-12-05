# Task: owners for a household

- Goal: say who owns each item when several people share a collection.
- Design (owner chose "Managed People List", 2026-12-05): `people` list in the inventory file, managed on a People tab; optional `ownerId` on Beyblades, parts, stadiums and accessories; owner filter, summary, search and CSV follow it.
- Not taken: free-text owner field.
- Rules: names unique; a person who owns items cannot be deleted; parts typed in a Beyblade take its owner and never reuse another person's spare; one owner per part record.
- Done when: `npm test`, `npm run check`, `npm run build` pass.
- Executor: Claude
