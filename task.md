# Task: sold price links

- Goal: help the owner estimate value without a price feed.
- Design (owner chose option 1, 2026-12-05): "Check sold prices" link on Beyblade, part, stadium and accessory cards, opening eBay's sold listings for the name. No fetching, no API key; the value is typed in by hand.
- Not taken: Beycentral data (needs their written permission), eBay Browse API (asking prices; license unread), PriceCharting (no toy coverage found).
- Files: `src/domain/market.ts`, `src/components/ui/Card.tsx`, three list components, `README.md`, tests.
- Done when: `npm test`, `npm run check`, `npm run build` pass; merged and live.
- Executor: Claude
