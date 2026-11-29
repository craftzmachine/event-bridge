# Extending Event Bridge

## Adding an app
1. **Logic:** pure rules in `src/lib/<app>.ts` with `src/lib/<app>.test.ts`. Storage through `useStoredList` (`src/state/local.ts`) with a new `event-bridge.<app>.v1` key.
2. **Page:** `src/pages/<App>.tsx`, using `PageHeader` (crumbs, title, subtitle, actions, `help` topic) and `EmptyState`.
3. **Route:** in `App.tsx`, add the route to `APP_ROUTES` and render the page with `lazy()`.
4. **Navigation:** add it to `APPS` in `src/lib/nav.ts` (id, label, description, `#/<id>` href, icon) and to one group in `APP_GROUPS`. `nav.test.ts` checks every app is in exactly one group. Add an icon to `src/components/icons.tsx` if needed.
5. **Help:** a topic in `src/lib/help.ts` (steps, tips, FAQs, shortcuts, related) and, if the app has a screen, a figure in `src/components/help/figures.tsx`. `help.test.ts` checks every app has one.
6. **Search:** if it has records people look for, index them in `src/lib/quickSearch.ts`.
7. **Docs:** a page in `docs/user-guide/`, linked from its README.
8. **Styles:** new markup uses Tailwind utilities mapped to tokens, or a new feature block at the end of `app.css` with its own phone rules.

## Adding a built-in theme
1. In `src/styles/tokens.css`, copy a theme block and redefine every token. Match both `:root[data-theme="<id>"]` and `[data-page-theme="<id>"]`.
2. Add it to `THEMES` in `src/state/appearance.ts` (id, label, swatch).
3. Add it to `PAGE_THEMES` in `server/page.ts`, so shared pages accept it.
4. Check the sans and mono font modes, and the six existing themes, still read well.

## Adding a token
1. Define it in every theme block in `tokens.css`.
2. Derive it in `deriveTokens` (`src/lib/brandLook.ts`) so brand looks have it too; if it's text, hold it to a contrast ratio with `fixContrast`, and add it to the preset test in `brandLook.test.ts`.
3. If utilities should use it, map it in `src/styles/tailwind.css`.

## Adding a brand-look preset or font
- **Preset:** add `{ id, label, look }` to `PRESETS` in `brandLook.ts`. The tests check every preset passes AA.
- **Font:** add it to `FONT_CHOICES` and to the Google Fonts link in `index.html`. The CSP already allows Google Fonts.

## Adding a floor-plan kind
1. `src/types.ts`: the kind in the item union.
2. `KINDS` in `src/lib/layout.ts`, with size presets in `SIZE_PRESETS` if useful, and its tier in `tierOf` if it's a floor covering.
3. A palette group in `PALETTE_GROUPS`.
4. 2D: `ZoneDetail` in `src/components/layout/ItemNode.tsx`, a `KindIcon`.
5. 3D: parts in `buildScene` (`src/lib/layout3d.ts`) plus a test.
6. PDF and PNG: `layoutSvg` in `src/lib/exportSeating.ts`.

## Adding a 3D décor option
Décor choices are `Decor3D` on the layout (`src/types.ts`). Map a choice to colours or lights in `src/lib/decor3d.ts` (pure, tested), add its control to `src/components/layout/Decor3DPanel.tsx`, and use the mapped value in `Plan3D.tsx`. Keep new fields optional so older plans read as before.

## Adding a configuration field
Update `src/types.ts` **and** `src/config/validate.ts` (which produces the human-readable errors), and if it's editable in Settings, `BRAND_FIELDS` and `checkSettings` in `src/lib/settings.ts`.

## Adding an API endpoint
See [Server API](04-server-api.md#adding-an-endpoint).
