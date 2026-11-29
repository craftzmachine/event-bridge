# Developer guide

How Event Bridge is built, and how to change it safely. The repository's `CLAUDE.md` is the detailed reference for every feature's rules; this guide is the map.

1. [Architecture](01-architecture.md): the big picture, routing, configuration and data flow
2. [State and storage](02-storage.md): every storage key, and how to change saved shapes safely
3. [Extending Event Bridge](03-extending.md): adding an app, a theme or brand token, a floor-plan kind
4. [Server API](04-server-api.md): the 12 endpoints and the rules they keep
5. [Testing, CI and releasing](05-testing.md)

## Quick start
```bash
npm install
npm run dev                  # http://localhost:5173 (also serves /api through a Vite plugin)
npm test                     # Vitest, all tests
npx tsc -b                   # type-check only
npm run build                # tsc -b && vite build → dist/
npx vite preview --port 4173 # the production build, with the real security headers
```
Node 20 or newer. For local sharing, run `node scripts/visualize-setup.mjs --dev` once (it writes a gitignored `.env.local` with in-memory storage).

## Stack
| | |
|---|---|
| App | Vite, React 18, TypeScript (strict, `noUnusedLocals/Parameters`) |
| Styling | Plain CSS (`src/styles/tokens.css`, `src/styles/app.css`) plus Tailwind v4 utilities mapped to the theme tokens |
| Exports | ExcelJS, pdfmake 0.2 (both lazy-loaded) |
| Floor plans | Konva and react-konva (2D), three.js and @react-three/fiber (3D), pdf.js for background drawings (all lazy) |
| Server | Vercel Functions (`api/`), handlers in `server/`, Upstash Redis and a private Vercel Blob store |
| Tests | Vitest 4, in Node |

There's no router library, no state library and no linter.

## Code map
| Path | What's there |
|---|---|
| `src/App.tsx` | Hash routing, the session gate, the open proposal |
| `src/main.tsx` | Applies the brand look and appearance before first paint, mounts the app |
| `src/pages/` | One component per route (most are `lazy()`); `Builder.tsx` is the proposal wizard |
| `src/components/` | Shared UI: `AppShell` (sidebar, top bar, dock), `PageHeader`, `EmptyState`, help, floor-plan editors in `layout/`, RSVP in `rsvp/`, Settings parts in `settings/` |
| `src/lib/` | Pure logic with tests beside it (`*.test.ts`): totals, exports, status, functions, guests, layout, seating, 3D scene, expenses, CRM, help, search, brand look… |
| `src/state/` | Hooks and storage: proposals, settings, appearance, brand look, local lists, IndexedDB stores |
| `src/config/` | Loading and validating `public/config/*.json`, `ConfigContext` |
| `src/auth/` | The browser sign-in gate and login rules |
| `src/styles/` | Tokens, app styles, Tailwind mapping |
| `public/config/` | Company configuration (JSON), fetched at runtime |
| `server/` | API handlers, storage, crypto, rendering of shared PDFs |
| `api/` | One-line Vercel Function entry points |
| `docs/` | This documentation, also published at `#/docs` |
| `scripts/` | `visualize-setup.mjs` (secrets and staff accounts) |
