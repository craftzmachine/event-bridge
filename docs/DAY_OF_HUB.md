# Day-of Hub — first release design (Event Bridge)

## Context
Planners already keep a wedding's functions, vendors, guests and the on-site coordination sheet in Event Bridge, but on the day itself changes ("ceremony delayed 20 min", "baraat now 6:40") are passed on by phone calls and WhatsApp threads. This feature gives each wedding one shared, live day-of timeline. Vendors see only their part, guests see practical updates, and the planner can push a change to the right people in a few taps.

It builds on what exists rather than adding a new app:
- the event workspace (`#/events/<id>/<tab>`)
- functions (`Proposal.functions`, `fnOf`, `byFunction`)
- the coordination sheet (`src/lib/coordination.ts`: cues, duties)
- the vendor rolodex (`src/lib/vendors.ts`)
- the public RSVP page and its server (`#/rsvp/<token>[/<code>]`, `server/rsvp.ts`): personal codes, encrypted storage, identical 404s
- WhatsApp links (`src/lib/whatsapp.ts` `waLink`; the app never sends messages itself)

---

## 1. Feature overview
- **Name:** Day-of Hub (placeholder: `[NAME]`).
- **Where:** a new **Day-of** tab in each wedding's workspace, `#/events/<id>/dayof`.
- **What it holds:** a timeline per function, the vendors assigned to each item, and a feed of announcements.
- **Who sees it:**
  - **Planners (team, signed in):** build the timeline, assign vendors, mark progress, publish changes, post announcements.
  - **Couple:** a read-only view in their existing client portal, plus "Suggest a change" (see Assumption A3).
  - **Vendors:** a personal link (no account) showing only the items, times, locations and contacts they need. They can tap "Got it" on each change.
  - **Guests:** an **Updates** section on the existing RSVP invitation page, with shuttle times, directions and guest-facing schedule changes.
- **How changes travel:** planner edits stay a draft until **Publish**. Publishing updates the server copy, open pages refresh within about a minute, and the planner gets a prepared WhatsApp message for each affected person. No SMS or push in v1.

## 2. User flows

### Planner (couple's planner / Parinay team)
1. **Set up (days before):** open the wedding, go to the **Day-of** tab, then **Build timeline**. This starts from the functions and the coordination sheet's cues (prefilled, editable). Add items: time, duration, title, location, notes.
2. **Assign:** tag each item with vendors from the rolodex (or typed once for this wedding) and an owner on the team. Choose the audience: Team only, Couple, Vendors (tagged), Guests.
3. **Share:** **Create links**. Each vendor gets a personal link, sent with **Send on WhatsApp** (prepared text). The guest updates appear on the existing RSVP link; if there's no RSVP link yet, one is offered.
4. **On the day:** open **Live view**, which shows Now, Next and Later per function.
   - Mark an item **Started** or **Done**.
   - **Delay:** pick an item, choose "+10 / +15 / +30 / custom", and choose "this item only" or "this and everything after in this function". The screen shows the new times and lists who is affected.
   - **Publish change:** a summary screen lists the affected vendors, whether guests will see it (only for Guest-audience items), and a prefilled message per recipient. A checkbox opens WhatsApp for each one in turn.
5. **Announce:** **New announcement**, choose the audience (all vendors, chosen vendors, guests, couple), type a short text with an optional time or map link, then **Publish**.
6. **Track:** each change shows "4 of 6 vendors confirmed", with **Remind** (WhatsApp) beside each one who hasn't.

### Vendor (decorator, photographer, caterer, DJ…)
1. Opens their personal link on a phone. No sign-in; the link's code identifies them.
2. Sees: wedding name, date(s), **their** items only (time, place, what's expected, notes), the planner's on-site contact (tap to call or WhatsApp), venue directions.
3. A change shows a banner at the top ("Ceremony moved 7:00 → 7:20"), with **Got it**.
4. Announcements addressed to them appear in a short feed, newest first.
5. The page refreshes by itself while open, and shows "Updated 2 min ago".

### Guest
1. Opens the RSVP link they already have (personal or open).
2. Sees an **Updates** card above the invitation details: the latest announcement, shuttle times, venue map link, any changed function times.
3. Nothing to do. The page refreshes while open, and the most recent update shows its time.

### Couple
1. Opens their client portal (existing password link). A **Day-of** section shows the full timeline and announcements (read-only), plus the guest-facing preview.
2. **Suggest a change** sends a note to the planner, which shows in the Day-of tab and on the Dashboard's "Needs attention". The planner decides and publishes.

## 3. MVP scope

### Screens
| Screen | Role | Contents | Key actions |
|---|---|---|---|
| Day-of tab: **Plan** | Planner | Items by function: time, duration, title, location, vendors, owner, audience | Add/edit/reorder, build from coordination sheet, assign, set audience |
| Day-of tab: **Live** | Planner | Now / Next / Later, delays shown against the original time, unpublished changes count | Start, Done, Delay (this / this and after), Publish |
| **Publish** sheet | Planner | Diff of changes, affected recipients, prefilled messages | Publish, open WhatsApp per recipient |
| **Announcements** | Planner | Feed with audience and confirmations | New, Remind |
| **Links** | Planner | Vendor list with link state, last opened, confirmations | Create / refresh / turn off link, send on WhatsApp |
| Vendor page `#/day/<token>/<code>` | Vendor | Their items, changes banner, contacts, directions, feed | Got it, call/WhatsApp planner |
| RSVP page **Updates** card | Guest | Latest guest announcements, shuttle times, map, changed times | — |
| Portal **Day-of** section | Couple | Full timeline (no costs), announcements | Suggest a change |

### Information per role
- **Planner:** everything, including internal notes and team owners.
- **Couple:** every item except those marked Team only; no internal notes, no vendor rates or costs.
- **Vendor:** only items tagged to them, plus items marked "All vendors" (e.g. "Venue access opens"). Wedding name, date, venue, the on-site contact. **No** guest list, prices, other vendors' contacts or internal notes.
- **Guest:** only Guest-audience items and announcements, venue/map, shuttle info. **No** vendor names or contacts, no internal times.

### Deliberately in v1
- Timeline per function with delay shifting
- Vendor assignment and personal links
- Acknowledgements
- Announcements by audience
- The guest Updates card
- WhatsApp hand-off
- Auto-refresh by polling

### Out of v1
Listed in section 7.

## 4. Access rules and delivery

### Access
- **Planner:** existing staff session. Writes go through staff endpoints with `assertSameOrigin`, as the RSVP and share endpoints already do.
- **Vendor:** link token plus a vendor code, the same pattern as RSVP personal links.
  - The server returns only that vendor's cleaned snapshot.
  - Unknown, wrong, turned-off or expired links all get the same 404.
  - The code can be refreshed (old link stops working) or turned off per vendor.
- **Guest:** read through the existing public RSVP read. The Updates block is filtered on the server to Guest-audience content only.
- **Couple:** existing portal session (`liveShare` checks). "Suggest a change" is a rate-limited, plain-text, length-capped write, like `viewAnswers`.
- **Filtering is done on the server**, from a stored, encrypted day-of bundle that the planner publishes. The browser never receives a fuller copy and hides parts. Snapshot builders follow the `pageSnapshot` / `portalSnapshot` rule: costs, guest lists and internal notes are never included, and tests check this.

### How a change reaches people
1. **Audience is decided per item and per announcement:** Team, Couple, Vendors (tagged or all), Guests.
2. **On Publish,** the app diffs the new timeline against the last published one. Affected = tagged vendors on changed items, plus guests if any changed item is Guest-audience, plus the couple.
3. **The server copy is replaced** in one write. Each recipient's view is rebuilt from it on request, so no one sees a half-applied change.
4. **Open pages poll** every `[POLL_SECONDS = 60]` s and show a banner for changes since the viewer's last visit (stored on their device).
5. **The planner gets a WhatsApp hand-off** per affected vendor, using `waLink` and a message template (`{name}`, `{change}`, `{link}`). The app only opens WhatsApp; it never sends.
6. **Acknowledgements** are stored per vendor, per published version, under their own key (as RSVP replies are), so simultaneous taps can't overwrite each other.

### Fit with navigation and experience
- **No new sidebar app in v1.** Day-of is a workspace tab, between Coordination and Payments. Events and the Dashboard are where planners already go on the day.
- **Dashboard:** the Today strip gets a "Day-of live" link when an event is today, and couple suggestions and unconfirmed changes join "Needs attention".
- **Phone first:** the Live view and the vendor page are designed for phones in one hand (large tap targets, Now/Next at the top). They use the existing bottom-sheet dialog pattern and the theme tokens, and the vendor page uses the proposal's `pageTheme` like the RSVP page.
- **Supporting pieces:** Undo toasts for deleted items and announcements, a Help topic and figure (`help.ts`), docs pages, and a Quick Search action "Post an update".
- **Server endpoints:** the API is at its function limit (12, enforced by a test). New routes fold into existing files: staff writes into `api/staff/rsvp` (a `kind: "dayof"` body) and the public read into `api/rsvp`. Confirm with engineering (Assumption A6).

## 5. Acceptance criteria

### Timeline (planner)
- [ ] A planner can create, edit, reorder and delete timeline items per function. Each item has a time, duration, title, location, notes, vendors, owner and audience.
- [ ] "Build from coordination sheet" creates items from that function's cues without overwriting existing items.
- [ ] Delay "+N min, this and after" shifts only later items in the same function, and shows the original time next to the new one.
- [ ] Edits are drafts until Publish. The Live view shows a count of unpublished changes.
- [ ] Older proposals without day-of data open normally (all new fields optional).

### Vendor coordination
- [ ] Each assigned vendor can get a personal link. Refreshing it stops the old link from working, and turning it off returns 404.
- [ ] A vendor link returns only that vendor's items and "All vendors" items, the wedding name, date, venue and the on-site contact. A test asserts no prices, costs, guest data, internal notes or other vendors' contacts are present.
- [ ] After Publish, an open vendor page shows the change within `[POLL_SECONDS]` + 10 s, with a banner naming the old and new time.
- [ ] "Got it" is recorded per vendor per published version. The planner sees "x of y confirmed" and a Remind action that opens WhatsApp with a prefilled message.
- [ ] Wrong, unknown, turned-off and expired codes return the same response.

### Guest announcements
- [ ] A planner can post an announcement to: all vendors, chosen vendors, guests, couple (any combination). Text is plain and capped at `[ANNOUNCE_MAX = 500]` characters, with an optional time and https map link (`isMapUrl`).
- [ ] The RSVP page shows an Updates card with Guest-audience announcements and changed Guest-audience times only. A test asserts vendor names and contacts never appear.
- [ ] Guests without a personal code (open link) see the same Updates.
- [ ] Deleting an announcement removes it from every page after the next publish, with Undo in the app.

### Couple
- [ ] The portal shows the timeline without Team-only items or internal notes.
- [ ] "Suggest a change" is rate-limited and length-capped, and appears in the planner's Day-of tab and Dashboard "Needs attention".

### General
- [ ] All staff writes check the session and same origin. All stored day-of data is encrypted, like RSVP data.
- [ ] The vendor and guest pages work on a 375 px phone in all themes and pass AA contrast.
- [ ] `npx tsc -b`, `npm test` and `npm run build` pass. The API function count stays at 12.

## 6. Assumptions (editable placeholders)
- **A1** All times are local to the venue, assumed **`[TIMEZONE = Asia/Kolkata]`**.
- **A2** Vendors have a WhatsApp-capable mobile number; if not, the planner copies the link. `[CONFIRM]`
- **A3** Couples **suggest** changes and the planner publishes. Couples cannot publish to vendors or guests directly in v1. `[DECIDE: allow couple-published guest announcements?]`
- **A4** The timeline is edited on **one planner device** at a time, like other proposal data (localStorage). The published server copy is the shared truth. `[CONFIRM: acceptable for the team on the day?]`
- **A5** Polling every `[60]` s is within the free Redis/Blob quota for `[~30]` vendors and `[~500]` guests per wedding. `[ENGINEERING TO CHECK]`
- **A6** New endpoints can be folded into `api/staff/rsvp` and `api/rsvp` to stay within the 12-function limit. `[ENGINEERING TO CONFIRM]`
- **A7** Vendor links expire `[48 h]` after the last function date.
- **A8** Shuttle info is entered as announcements or Guest-audience items (no separate shuttle model in v1). `[CONFIRM]`

## 7. Future enhancements (not in v1)
- SMS, email or web push notifications (needs a sending provider and consent)
- Vendor accounts and a vendor's view across several weddings
- Several team members editing the timeline live at once (server-side drafts, conflict handling)
- Dependencies between items (e.g. "Pheras start 15 min after baraat arrives") with automatic shifting
- Vendor check-in ("arrived", "set up done") with timestamps, and photo proof
- Two-way messages or a chat thread per vendor
- Guest shuttle tracking or a seat finder on the Updates card
- An offline-capable vendor page (PWA) for venues with poor signal
- Translated guest updates (Malayalam, Hindi)
- A printed run-sheet PDF per vendor (reusing `exportCoordination`'s pdfmake setup)

## Verification (when implemented)
- **Unit tests:** pure helpers (shift/delay, diff, affected recipients, snapshot filters per role) and server handlers against `memoryKv`/`memoryFiles` (link codes, identical 404s, acknowledgement keys, rate limits).
- **One browser pass** on `npm run dev` with `node scripts/visualize-setup.mjs --dev`:
  1. Build a timeline, assign two vendors and publish.
  2. Open a vendor link in a second tab and delay an item.
  3. Confirm the banner appears and "Got it" is counted.
  4. Post a guest announcement and see it on the RSVP page.
- Run `npx tsc -b`, `npm test` and `npm run build` once before committing.
