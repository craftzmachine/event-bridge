# Architecture

```
            Browser (each team member's device)                          Vercel
 ┌──────────────────────────────────────────────────────┐      ┌──────────────────────────┐
 │  index.html → main.tsx (brand look, theme) → App     │      │  api/*.ts (12 functions)  │
 │                                                      │      │        │                 │
 │  App: hash route → page (lazy)                       │ ───▶ │  server/*.ts handlers     │
 │    AppShell: sidebar · top bar · dock · Ctrl+K       │      │        │                 │
 │                                                      │      │  Upstash Redis (records) │
 │  ConfigContext ◀── fetch public/config/*.json        │      │  Private Blob (encrypted │
 │                  ◀── + Settings saved on the device  │      │   files and bundles)     │
 │                                                      │      └──────────────────────────┘
 │  localStorage: proposals, lists, settings, views     │
 │  IndexedDB: expenses, proofs, backdrops              │
 └──────────────────────────────────────────────────────┘
```

## Principles
- **Static first.** The site is a static bundle with relative paths. Everything except sharing works on any static host.
- **Work lives on the device.** Proposals and lists are in `localStorage`, expenses and images in IndexedDB. JSON export/import moves them.
- **Configuration is data.** `public/config/*.json` is fetched at runtime with `cache: "no-store"`, validated, and exposed through `useConfig()`. Editing it changes the offering without a rebuild.
- **Pure logic, tested in Node.** Rules live in `src/lib/*.ts` as pure functions beside their tests; components stay thin.
- **Heavy code is lazy.** ExcelJS, pdfmake, Konva, three.js, pdf.js, the help drawings and most pages load with `import()` when first used.
- **Security is real only on the server.** The browser sign-in is a gate; anything shared with clients is checked server-side.

## Routing
`App.tsx` keeps the raw hash in state and derives the route, so links work on any static host without rewrites. `#/` is the public landing page; `#/docs`, `#/view/<token>` and `#/rsvp/<token>` are public too. The signed-in routes (`APP_ROUTES`) need a session: without one, the target is remembered and the user is sent to `#/login`, then back.

Signed-in pages render inside `AppShell`: a sidebar built from `APPS` and `APP_GROUPS` (`src/lib/nav.ts`), a top bar (search, appearance, account) and, on phones, a dock. The proposal Builder, sign-in, landing and client pages render outside it.

## Configuration
```
public/config/*.json ──fetch──▶ validate.ts ──▶ applySettings(saved settings) ──▶ ConfigContext
                                    │                     │
                                    └── errors: shown     └── a saved part that no longer
                                        instead of the app    validates is set aside, not fatal
```
`Loaded.base` keeps the files as shipped, so Settings can save only what differs.

## Theming
- `tokens.css` defines the palette and fonts as CSS variables for six built-in themes, each matched by `[data-theme]` and `[data-page-theme]`.
- The **brand look** (`src/lib/brandLook.ts`) derives the same token set from four colours and a few choices, contrast-checked, and writes them into a `<style id="brand-look">` for `[data-theme="brand"]`.
- `app.css` and Tailwind utilities use only tokens, never hard-coded colours, so every theme and brand look follows.
- Client-facing pages use a built-in page theme (`pageThemeOf`), never the brand look.

## Money
All totals come from `src/lib/totals.ts` and are mirrored by the Excel formulas (`exportXlsx.ts`) and the PDF totals (`exportPdf.ts`). Optional lines and offered upgrades never enter the Grand Total; GST is a reference figure. Change the three together.

## Proposals and outputs
A `Proposal` is edited in the Builder (functional updates only), rendered by `ProposalPreview`, and exported as Excel or PDF from the same structure. Shares send a cleaned snapshot (`pageSnapshot`, `portalSnapshot`) that never includes costs, budgets, guests, checklists or coordination sheets.

## Floor plans
One `VenueLayout` per function, edited on a Konva canvas in metres. Seating maps seats to guests. `buildScene` turns a layout into 3D parts for `Plan3D` (three.js); the decor choices (`Decor3D`) are saved with the layout. PDFs and PNGs use `layoutSvg`.

## Event Flow: a standalone module
`src/eventflow/` is self-contained: it imports only React and its own files, keeps its own state and styles, and runs without Event Bridge. `src/integrations/eventflow/` is the only code that knows both sides.

```
 src/eventflow/                         src/integrations/eventflow/       Event Bridge
 ┌─────────────────────────────┐  host  ┌─────────────────────────────┐   ┌───────────┐
 │ core/  steps, edits, dates  │ ◀───── │ host.tsx    proposal→source │ ◀─│ proposals │
 │ state/ own flows, templates │        │ signals.ts  what's done     │   │ payments  │
 │ ui/    board, panel, home   │ update │ wedding.ts  add-ons, bills  │   │ Day-of    │
 │ index.ts, EventFlowApp.tsx  │ ─────▶ │ panels.tsx  step screens    │ ─▶│ toasts    │
 └─────────────────────────────┘        └─────────────────────────────┘   └───────────┘
```

- **The contract** is `src/eventflow/host.ts`. The host passes an account, `notify`, a header and a list of `FlowSource`s. Each source has its `doc`, an `update(fn)`, its dates, `signals` (steps already done, blockers, due dates, what stops it closing) and optional panels for its steps. The module never sees a `Proposal`.
- **Public entry points** are `index.ts` (types and pure functions, safe for the main bundle) and `EventFlowApp.tsx` (the lazy UI). `boundary.test.ts` fails if the module imports app code, or if app code reaches past those two files.
- **To use it in another app**, copy `src/eventflow/` and render `<EventFlowApp />`; the `--ef-*` variables in `eventflow.css` set its look.
