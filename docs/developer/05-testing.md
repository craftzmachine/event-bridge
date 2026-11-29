# Testing, CI and releasing

## Tests
Vitest runs everything in Node:
```bash
npm test                                      # all tests
npx vitest run src/lib/totals.test.ts         # one file
npx vitest run -t "derives the round-off"     # one test by name
```
- Pure logic in `src/lib` has a test file beside it. Prefer testing the pure function over a component.
- Exports are tested for real: `exportXlsx.test.ts` builds a workbook, `exportPdf.test.ts` renders a PDF with pdfmake's Node printer. To look at the PDF, run with `PDF_SAMPLE=<path>` (in PowerShell, `$env:PDF_SAMPLE="<path>"`) and open the file.
- Config tests read the real `public/config/*.json`.
- Server handlers are tested with memory stores in `server/*.test.ts`.
- Sign-in tests use throwaway accounts passed to `checkCredentials(email, password, accounts)`, never real ones.
- Docs: `docs.test.ts` checks every documentation page has a title and that links between pages resolve.

## Type-checking
`npx tsc -b`, strict, with unused locals and parameters as errors.

## In the browser
`.claude/launch.json` defines `proposal-builder` (the dev server) and `proposal-builder-prod` (`vite preview` of `dist/`). The preview sends the same security headers as `vercel.json`, so CSP problems show up locally.

Things that need care when testing in a browser:
- Konva handles mouse and pointer events separately, so a simulated drag needs both.
- pdf.js waits on `requestAnimationFrame`, which pauses in a hidden tab.
- Fullscreen may never resolve in an embedded view; `VenuePlan` falls back to filling the window after 900 ms.

## CI
`.github/workflows/ci.yml` (Node 22) runs `npm ci`, `npx tsc -b`, `npm test` and `npm run build` on every push and pull request to `main`.

## Releasing
Vercel deploys `main`. Work on a branch, open a pull request, let CI pass, merge. Check **Deployments** shows the commit live.

## Conventions
- Use `todayISO()` for today's date, never `toISOString()` (UTC).
- Always use braces in `useEffect` bodies.
- Grid columns holding scrolling content are `minmax(0, 1fr)`.
- Never hard-code colours; use tokens or `color-mix` with tokens.
- Don't import ExcelJS, pdfmake, Konva or three.js from UI code that's in the main bundle; `await import()` them.
- Keep plaintext credentials out of source, tests and docs.
