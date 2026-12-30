@AGENTS.md

# U3 Commerce

Production e-commerce platform for a U3DEVLABS client. Read `docs/ARCHITECTURE.md` before backend work and `docs/DESIGN_SYSTEM.md` before UI work.

- Work in phases. Do not start another major phase without being asked.
- JavaScript only: no TypeScript files.
- Business logic lives in `src/server/modules/<name>`; other code imports only its `index.js`.
- Wrap Route Handlers in `createRouteHandler` and validate input with `parseJsonBody` or `parseSearchParams`.
- Money is integer minor units. Never trust a payment result from the browser.
- Label mocks and placeholders as such. Never invent image URLs.
- Use the project skills in `.claude/skills` when their topic applies.
- Before calling work done: `npm run check`, `npm run test:integration` and `npm run build`.
