# Event Bridge — Parinay Weddings

**Event Bridge** is the Parinay Weddings (Events IQ) team's workspace for planning celebrations, from the first enquiry to the last expense. It carries the Parinay crest, and everything is reached from one **Dashboard**:

| App | What it's for |
|---|---|
| **Dashboard** | today at a glance: upcoming events, money waiting and received, and everything that needs attention |
| **Events** | every wedding in play, each with a workspace: overview, guests and RSVP, venue layout, seating, checklist, on-site coordination sheet, questionnaires, payments, expenses |
| **Floor Plans** | floor plans and seating not tied to a wedding: venue layouts, mock-ups, the vendor inventory and a hands-on tutorial |
| **Guests & Seating** | every wedding's guest list, RSVP replies, floor plans and seating, with a click into each one |
| **RSVP Maker** | every wedding's invitation: design it (kasavu, floral, temple or minimal), preview it on a phone, send personal RSVP links on WhatsApp |
| **Proposal Studio** | build tailored proposals and export a branded Excel workbook or a client-ready PDF |
| **CRM** | enquiries from first message to booking, and the clients behind your proposals |
| **Tasks** | the team's tasks and every wedding's checklist, as a list, board or calendar |
| **Vendors** | the rolodex: who to call, what they charge, what you've paid them |
| **Vendor Manager** | each event's vendor coordination checklist (called, follow-up, confirmed), shared as Excel with dropdowns and filters |
| **Questionnaires** | ask families what they want once, and keep the answers |
| **Client Portal** | each family's private page: their proposal, to-dos, payments and questionnaires |
| **Expenses** | event and company spending with proof, staff advances, and handovers for review |
| **Venue Directory** | 29 halls, hotels and resorts in and around Thiruvananthapuram |
| **Visualize Proposal** | share a PDF or Excel proposal as a private, password-protected, view-only page |

**Docs:** the full [user guide](docs/user-guide/README.md) (every app, admin setup, FAQ, glossary) and the [product plan](docs/PRODUCT_PLAN.md) (pricing tiers and the roadmap for selling Event Bridge to other planning companies).

New to it? Sign in and open **Help** in the top bar for a step-by-step guide to every app, or follow **Wedding Quest** (the gold button, bottom right): a two-minute spotlight tour and a list of missions that tick themselves off as you go.

Proposals and their exports are branded **Parinay Weddings**, because that's what clients receive. Event Bridge is the name of the app the team uses.

## Navigation

**A sidebar lists every app, grouped as Weddings, Sales and Operations, with Home (the Dashboard) at the top and Help and Settings at the bottom; Ctrl+K (or Search in the top bar) jumps straight to any wedding, client, vendor, task, floor plan or help step.** The sidebar folds to icons, and on tablets it slides in from ☰. On phones a bottom bar carries Home, Events, Studio, Expenses and Search. After sign-in you land on the Dashboard, which opens with a **Today** strip (next event, what needs you, money received this week). The top bar carries Search, the theme and font buttons, your account and **Sign out**. Until the team has set things up, a **Set up Event Bridge** checklist on the Dashboard walks through company details, the catalogue, and the first enquiry, proposal and share.

**Documentation** (`#/docs`, public): the user manual, the admin & setup guide and the developer guide, from the Markdown files in [`docs/`](docs/), with search. Start at [docs/user-guide/README.md](docs/user-guide/README.md), [docs/admin/README.md](docs/admin/README.md) or [docs/developer/README.md](docs/developer/README.md).

**Help** (`#/help`, also **Help & how-to** on the Dashboard): a guide to every app with numbered steps, a drawing of the screen whose numbers match the steps, tips, keyboard shortcuts and common questions, plus the Dashboard, getting started, your data and backups, Wedding Quest and every shortcut in one place. Search points at the exact step (`#/help/<topic>/<step>`, for example `#/help/expenses/5`). Every app page also has a **?** next to its title that opens its guide in a side panel without leaving the page. Opening a proposal still fills the screen with the Builder.

The public landing page has only the brand and **Team sign in** (or **Dashboard** when signed in). It introduces Event Bridge with the team's photos, every app, the starting packages and **Plans and pricing** (Starter, Professional, Enterprise; prices and features live in `src/lib/plans.ts`, kept in step with `docs/PRODUCT_PLAN.md`).

**Wedding Quest:** a light-hearted guide in the bottom-right corner of every signed-in page.
- **First visit:** a welcome card on the Dashboard offers a spotlight tour of the Dashboard, Proposal Studio, the CRM and Events. You can replay it any time.
- **Quest log:** missions like "Start your first proposal", "Catch an enquiry" or "Befriend a vendor" tick themselves off when you actually do them.
- **Levels:** each quest earns XP, taking you from **Fresh Garland** to **Muhurtham Legend**. Progress is kept in this browser.
- **The tour:** stops at the apps bar, the four figures, upcoming events, "Needs attention", then Proposal Studio, the CRM and Events. Use **Next**/**Back**, the arrow keys, or **Skip tour**.
- **Where:** open the quest log from the gold button any time; **Show me** next to a quest takes you to the right page.

| Address | Page |
|---|---|
| `/#/` | landing page: what Event Bridge does, its apps and packages (public) |
| `/#/login` | sign-in, with a **Back to home** link |
| `/#/dashboard` | the team dashboard (needs sign-in) |
| `/#/events` | every wedding in play; `/#/events/<proposal id>` for one wedding's workspace, `/#/events/<proposal id>/<tab>` for a tab such as `guests`, `layout` or `seating` (needs sign-in) |
| `/#/plans` | Floor Plans: standalone layouts and seating; `/#/plans/<id>/<tab>` opens one at `layout`, `guests` or `seating` (needs sign-in) |
| `/#/guests` | Guests & Seating: every wedding's guests, replies, floor plans and seating (needs sign-in) |
| `/#/crm`, `/#/tasks`, `/#/vendors`, `/#/vendor-manager`, `/#/questionnaires`, `/#/portal` | the CRM, tasks, vendor rolodex, questionnaires and client portals (need sign-in) |
| `/#/expenses` | event expenses and handovers; `/#/expenses/<proposal id>` for one event, `/#/expenses/company` for the company's own (needs sign-in) |
| `/#/studio` | Proposal Studio (needs sign-in) |
| `/#/venues` | Venue Directory (needs sign-in) |
| `/#/visualize` | Visualize Proposal: upload and share (needs sign-in) |
| `/#/settings` | company settings: details, logo, money defaults, terms and catalogue (needs sign-in) |
| `/#/help` | Help: how to use each app; `/#/help/<topic>` opens at one (needs sign-in) |
| `/#/view/<code>` | a client's private proposal link (password-protected; `/#/view` lets them paste a link) |
| `/#/rsvp/<link>/<code>` | a guest's RSVP page (public; the code makes it personal to one household) |

Opening an app while signed out goes to sign-in first, then straight back to that app; signing in from the landing page lands on the Dashboard.

## Proposal Studio

1. **Sign in** with an authorised team account, then open the **Proposal Studio** tile on the Dashboard (or **New proposal** at the top of the Dashboard).
2. **Client & event**:
   - **The basics:** client name, one or more event dates (pick a date, then **+ Add date** for multi-day celebrations; each shows as a removable chip), contact, venue (with suggestions from the venue directory) and location. The quotation reference is filled in automatically.
   - **Guests and budget:** the guest count, and the family's budget. When the guests are more than the chosen directory venue's largest space holds, a warning says so, here and on the Review step.
   - **Functions** (optional), for a celebration over several functions: add Haldi, Mehendi, Sangeet, Muhurtham, Nikah, Reception or your own, each on one of the event dates. Every element then belongs to a function, and the preview, PDF and Excel show each function with its own subtotal; the Sub Total is their sum. Without functions, the proposal is one list as before.
3. **Occasion**: any event type (Wedding, Engagement, Reception) with any ceremony style (Hindu, Christian, Muslim).
4. **Elements**: browse the catalogue, filtered to the chosen occasion (or show everything), search, and filter by category.
   - **Each element:** set qty, rate (or *as per actuals*), notes for the client, optional upgrades, and whether it is an *additional option*. You can also reorder elements or add a custom one-off line.
   - **Functions:** with functions, **Adding to** picks the function new elements go into, and the selection is grouped by function.
   - **Guest count:** **Follow the guest count** makes an element's quantity the guest count × a per-guest factor (1 chair per guest, 0.1 for one table per ten). Catalogue elements can set this with `"perGuest"`.
   - **Budget:** a bar under the totals compares the quote with the budget. When it's over, it suggests up to three lower-priced elements from the same category, each with **Swap**.
   - **Internal cost:** each element has a cost per unit. It's for the team only and is never shown to the client or exported.
5. **Review**: a branded preview of the proposal as the client will see it. Adjust co-ordination %, round off the Grand Total (one-click suggestions) and edit notes and terms. The side column also has:
   - **Payments:** the payment plan as milestones of the total including GST. By default that is 70% on booking and the balance 7 days before the first event date, following the terms; change it in `brand.json` (`paymentPlan`, `balanceDueDays`) or per proposal with **Change the plan**. **Record a payment** (date, amount, method, reference) gives it a receipt number, and **Receipt** downloads a branded receipt PDF with the amount in words. Paid, due soon, overdue and the balance are shown.
   - **Margin** (team only): the quote, the cost and the margin, each element's margin, and a warning below your minimum (20% by default). **Load cost sheet** reads an Excel or CSV file of element names and costs into this device, and new elements take their cost from it. Costs are never written to `public/config`, which anyone can download.
   - **Save as a package for next time:** keeps the occasion, elements, functions and terms (no client, dates, payments or costs).
6. **Send it**: under **Send it to the client**, choose how the client gets it:
   - **Web page**: a private, password-protected page in a theme you pick (any of the site's six). **Preview page** shows it full-screen exactly as the client will see it, and you can switch themes there. **Create private link** gives you the link and password. On the page, the client can approve the proposal or ask for changes.
   - **PDF**: **Download PDF** saves the A4 document to send yourself; **Share as private link** puts it behind a link and password instead.

   **Export to Excel** (with a PDF in its ▾ menu) is still there for the editable workbook.

**Venue Directory**: the **Venue Directory** tile on the Dashboard, or **Browse venues** in Proposal Studio, opens a searchable list of 29 hotels, resorts, convention centres and wedding halls in and around Thiruvananthapuram. Each venue shows its name, area, type, star rating, photo and event spaces. You can search, filter by type (hotels, resorts, event venues) and area, open the full details, or **Start proposal** to begin a quotation with the venue already filled in. The Venue field in step 1 also suggests directory venues.

**Quotation references** are generated automatically when a proposal is created or duplicated, in the form `YYYYDDMM-ABC`: year, day, month, then three random capital letters (3 Nov 2026 → `20260311-KQZ`). They are unique among the proposals on that device and cannot be edited. Drafts saved before this feature were given one dated from when they were created.

**Themes and fonts**: the theme button switches between Parinay, Solarized Light, Solarized Dark, Nord, Dark and White. **Dark** is the default for everyone (themes picked before this change were reset to Dark once); after that, a theme someone picks is kept. The **Aa** button cycles the font between Classic, Sans Serif and Mono. Both apply across the whole app and are remembered on each device.

**Status and overview**: in the Review step, mark a proposal **Draft**, **Sent**, **Accepted** or **Lost**. The Proposal Studio home then shows:
- **This month at a glance:** the value sent to clients and the value accepted, each as Grand Totals, plus the win rate (accepted out of those accepted or lost).
- **Filters and search:** filter the list by status, or search by client, reference or venue.
- **Status on each card:** with the date it last changed.

Duplicating a proposal starts the copy as a draft, with the payment plan but no payments.

**Packages**: **Start from a package** on the Proposal Studio home starts a new proposal from a saved package. It lists your own packages (kept on this device) and the team's, from `public/config/packages.json`. That file ships empty: use **Save file** on one of your packages and add it to the file's `"packages"` list to share it with everyone. Team packages also appear on the landing page with their starting price.

**Sending the link**: after a private link is created, **Link on WhatsApp** and **Password on WhatsApp** open WhatsApp with each message ready, as two separate messages, addressed to the client's number when it looks like a mobile number. **Email the link** opens your email. Nothing is sent until you press Send.

**Dashboard** (`#/dashboard`, where sign-in lands): the team's home, and the only way into the apps.
- **Header:** a greeting with today's date, and **New proposal** and **Add expense**. **Add expense** opens the add-expense form right there: choose what it's **For** (Company or an event; it starts on the one you used last, or the next event), attach the proof and save.
- **Apps bar:** all thirteen apps, one click each.
- **Four figures:** upcoming events (and functions in the next 7 days), awaiting decision (the value of proposals sent, and the win rate), received this month (and what's still to come, plus the margin when costs exist), and needs attention (red when something is overdue).
- **Upcoming events:** the next functions with date, client, function, venue, guests and status, or **Calendar**: a month grid with each day's functions. Pick a day to list it. Each opens the event's workspace.
- **Needs attention:** one list, most urgent first:
  - overdue payments and overdue tasks
  - proposal follow-ups: changes the client asked for, events within 14 days still only sent, links ending within 3 days, links opened with no answer after 3 days, links not opened after 2 days
  - enquiry follow-ups from the CRM
  - payments due in the next 14 days
  - questionnaires waiting for answers

  Each links to where it's dealt with, with **WhatsApp** where there's a number. The first proposal follow-ups also show as **To do** on the Studio home. Link activity needs Visualize Proposal to be set up.
- **Pipeline:** one bar of the proposals in play (draft, sent, accepted, in deepening gold), with a legend of counts and values.
- **What's selling:** wins by occasion.
- **Spending this month:** on events and by the company, with how many lack proof.

**CRM** (`#/crm`): enquiries from first message to booking.
- **An enquiry holds:** where it came from, the occasion, date, guests, budget and venue in mind, and its stage: New, Contacted, Meeting, Proposal sent, Won, or Lost (with a reason).
- **Following up:** a next follow-up date, and a log of calls, meetings, WhatsApp messages and notes.
- **Views:** **Board** (move cards with the arrows), **List** (follow-ups first) and **Clients** (everyone behind your proposals, one per mobile number).
- **Create proposal:** opens a new proposal filled in from the enquiry, and the enquiry then follows it: sent, accepted (Won) or lost.
- **Saving:** kept in this browser; use **Export** and **Import** to move it.

**Tasks** (`#/tasks`): the team's own tasks and every wedding's checklist together.
- **Filters:** Mine, Whole team or Family's, and by event.
- **Views:** a list grouped by Overdue, This week, Later and Done; a board; or a calendar.
- **Linked:** ticking a checklist task here ticks it in the wedding's workspace.
- **Team tasks** have a due date, who's doing it, an optional event, priority and notes. They're kept in this browser, with **Export** and **Import**.

**Vendors** (`#/vendors`): the rolodex.
- **For each vendor:** category, contact, phone (with **WhatsApp** and **Call**), UPI ID (shown masked), area, prices, a 1–5 rating, tags and notes.
- **Finding them:** search and filter by category and area.
- **Spend:** each card shows what's been paid to that vendor across events, from your expenses, and expenses suggest rolodex names.
- **Saving:** kept in this browser with **Export** and **Import**. A shared team list can go in `public/config/vendors.json` (read-only in the app).

**Vendor Manager** (`#/vendor-manager`): a vendor coordination checklist per event, not tied to a proposal.
- **Checklist:** event name, location, date and coordinator, then items in ten categories (vendors, hostesses, lighting, sound, stage and décor, entertainment, catering, security, transport, power backup). **Paste a list** reads lines like "5 Long Table" or "Swathi Sounds + 2 Cordless + DJ config" into items (quantity, vendor, guessed category) with a preview to fix first.
- **Calling:** one line per item; its panel has the vendor (suggested from the rolodex), Call, WhatsApp, and one tap for how the call went (Confirmed, Call back, No answer, Declined) with a follow-up date and an activity log. The tap can cover the vendor's other open items.
- **Tracking:** confirmed, to call, follow-ups and overdue at the top; To call, Follow-up, Confirmed and All views, search and a team member filter.
- **Excel:** **Download Excel** gives colleagues a workbook with Yes/No and status dropdowns, filters, colour-coded sections, spare rows and a summary that recalculates.
- **Saving:** kept in this browser with **Export**, **Import** and **Duplicate** for the next event.

**Questionnaires** (`#/questionnaires`): questions for the family, built once.
- **Questions:** short answer, paragraph, one or several choices, date, number, or yes/no, each optionally required, with hints and reordering.
- **Sending:** pick a wedding under **Send to a wedding**.
- **Answers:** the team can fill them in from a call in the event's **Questionnaires** tab; the family answers in their client portal.
- **Team list:** `public/config/questionnaires.json` holds the team's (it ships an initial planning questionnaire). Your own are kept in this browser.

**Client Portal** (`#/portal`, needs Visualize Proposal set up): one private, password-protected page per family.
- **What the family sees:** their proposal (to approve or ask for changes), their to-dos (checklist tasks marked for the family), the payment schedule and their questionnaires to answer.
- **Create portal:** gives you the link and password to send.
- **Update portal:** sends them the latest, on the same link with the same password.
- **Turn off:** ends it.
- **Their answers** come back into the wedding's questionnaires when you open the Portal page or the event.
- **What it never shows:** your costs, the family's budget figure or the team's own tasks.

**Events** (`#/events`, a Dashboard tile): every wedding in play, meaning accepted proposals and anything with a date. **Upcoming / Past / All**, with search, a countdown and checklist progress. Open one for its workspace (`#/events/<id>`), also linked from Studio cards (**Event**) and the Builder's top bar. It has these tabs:
- **Overview:**
  - when: the countdown and functions
  - progress: checklist, payments received and spending against the quote, with money still with staff
  - the client, with **WhatsApp**, guests, budget and their answer on a shared link
  - the venue, with its capacity check
- **Checklist:** the wedding's to-do list. **Start the checklist** fills it from the team's list in `public/config/checklists.json`, each task due a number of days before the first event date (negative for after) and owned by the team or the family. Edit that file to change the list for every new wedding (validated; `eventTypes`/`ceremonyStyles` limit a task, like catalogue elements).
  - **Views:** **List** groups tasks as Overdue, This week, Later, No date and Done; **Board** has To do, Doing and Done columns, with buttons to move cards. Ticking a task records who and when.
  - **Changing tasks:** **Add a task**, **Edit** and **Delete**.
  - A duplicated proposal starts its checklist again, and the checklist never appears on anything the client sees.
- **Coordination:** the On-Site Event Coordination & Responsibility Sheet, one per function. The proposal fills in the client, function and date, venue and guest count; coordinators fill in the contacts, team (C1–C3), hostesses H1–H6, the timeline, readiness checks, the live issue log and the post-event handover. **Responsibilities for** picks the duties printed in section 5 (Hindu wedding, Reception, Sangeet or Other). **Export PDF** prints that function's sheet (or **Export all functions**) in the company branding, with blank fields left as ruled boxes to finish by hand. It's internal: never on anything the client sees, and a duplicated proposal starts without it.
- **Payments:** the same payment plan and received payments as in Studio, editable here.
- **Expenses:** the event's ledger.
- **Proposal:** the quotation's totals and elements per function, with **Open in Studio**.

**Event expenses** (`#/expenses`, the **Expenses** tile on the Dashboard; also on each proposal card, the event workspace and the Builder's top bar): what's spent on each wedding, with its proof, handed over to a colleague to check.
- **Recording an expense:** **Add expense**.
  - **Proof:** attach the GPay screenshot or a photo of the receipt (**Take photo**, **Choose screenshot**, or paste with Ctrl+V). Images are scaled down and kept on this device.
  - **Details:** amount, date (and time), who was paid, what it was for, the category, the function, who paid (you, a colleague or the company account), the method, and the UPI transaction ID / UTR and payee UPI ID when paid by UPI.
  - **Categories:** the defaults are Purchases, Ceremonial, Travel, Food & refreshments, Décor & flowers, Vendor payment, Staff & labour and Other. **+ New category…** adds your own; team-wide ones go in `brand.json` as `expenseCategories`.
  - **Entry is manual for now.** Reading the details from screenshots automatically is the next phase. There's no direct Google Pay connection: a website can't read payment notifications, and no Google Pay API for this is known.
- **Safeguards:**
  - A UPI transaction ID already recorded for the event **blocks** the save, with a link to the earlier entry.
  - A screenshot attached before, the same amount to the same vendor on the same day, no proof, an amount over ₹1,00,000, or a date far outside the event all ask you to confirm.
  - Expenses without proof are marked **Proof missing**.
  - UPI IDs are shown masked (`an…on@okaxis`) to others.
- **The ledger:** spending so far (against the quote, for reference), what needs attention, totals by category and by who paid, and filters (category, payer, proof missing, possible duplicates, queried, removed) with search.
  - **History:** every edit is recorded with who and when, under **History** in the expense.
  - **Removing:** needs a reason, and the expense can be restored.
- **The Expenses home** (`#/expenses`): **Add expense** (the same quick form as the Dashboard's), **Receive a handover**, this month's spending, what's missing proof and what's with staff, the most recent expenses across every ledger, and a searchable list of ledgers with **Company** first.
- **Company expenses** (**Company** at the top of the ledgers on the Expenses home, or `#/expenses/company`): the company's own running costs, not tied to any proposal, such as rent, fuel, ads, wages and equipment.
  - **The same ledger as an event:** proof, safeguards, history, staff advances and handovers all work the same way, but there's no event date check and no quote.
  - **By month:** it opens on this month; the month picker (or **All months**) filters the list and the figures, and the first figure also shows last month and the year so far.
  - **Categories:** Office & rent, Utilities & internet, Fuel & travel, Marketing & ads, Salaries & wages, Equipment, Professional fees, Bank charges and Other. Team-wide extras go in `brand.json` as `companyExpenseCategories`.
  - **Handover:** **Prepare handover** covers the chosen month (`Expenses_COMPANY-2026-11_<date>.zip`). After it's reconciled, **Clear from this device** removes only that handover's expenses.
  - **Remembered:** the switch remembers your last choice on this device, so the Expenses tile opens where you left it.
- **Staff advances** (money given to a team member for the event's purchases):
  - **Giving money:** **Give money** on the event's ledger: the team member's sign-in email, what it's for, the amount, how it was paid, a settle-by date (3 days after the last event date by default) and an optional limit for one expense.
  - **Spending it:** when that person adds an expense, **From my advance (₹x left)** is chosen for them. Going over the advance or the limit asks them to confirm; it's allowed, because events can't wait.
  - **The card:** each advance shows given, spent, returned and what's left, with a state (open, running low, overspent, settle now, ready to close, closed). Alerts cover running low (under 20% left), overspending, a passed settle-by date and expenses without proof for over 24 hours. Your own advance shows as one big "₹x left".
  - **Settling:** what's due = given − accepted spending − cash returned + repaid. Rejected expenses, and ones without proof that the reviewer didn't check, aren't accepted, so that money stays owed. Queried and unreviewed expenses hold the settlement. Open an advance to **Record cash returned**, **Repay overspend**, **Give more** or **Close**. Closing needs nothing due, or a written-off amount with a reason. A closed advance can be reopened, with a reason.
  - **Nothing is deleted:** a wrong entry is **Reversed** with a reason, and every change is in the advance's history.
  - **Who can manage advances:** list sign-in emails in `brand.json` as `"advanceManagers": ["…"]`. Without it, anyone signed in can give money and settle. Others can see advances but not change them.
- **Handing over:**
  1. **Prepare handover** shows a checklist (proof missing, possible duplicates, open queries) and what to reimburse to each person who paid. Add a note, then **Create handover file**.
  2. Send the `.zip` to the colleague who'll check it. It holds `summary.pdf`, `expenses.xlsx` (with an **Advances** sheet when there are any), the proof images named by date, vendor and amount, and the data file.
  3. The colleague opens **Expenses → Receive a handover** on their device. Event Bridge checks every image's fingerprint, and refuses the file if anyone who recorded or edited the expenses, or gave, held or moved money on its advances, tries to review it. The review page shows what's due on each advance as decisions are made, and the reply carries it back to the advance's history.
  4. They mark each expense **Checked**, **Query** (with their question) or **Reject** (with a reason), then **Sign off**. That downloads a reply file and a handover receipt PDF. All checked means **Reconciled**; any query or rejection means **Returned with queries**.
  5. Back on the recorder's device, **Prepare handover → Import the reply** marks each expense with the review.
  6. Once reconciled, **Clear from this device** removes the event's expenses, screenshots and closed advances there. Open advances stay, since money is still out.
- **Privacy:** expenses and screenshots are kept in this browser only (IndexedDB, not encrypted), so use your own phone. The handover file is an ordinary ZIP: send it only to the reviewer, and delete it after sign-off. Moving expenses to the server, with real access control, comes once Visualize Proposal is set up.

Drafts save automatically in the browser on each device. Use **Save file** / **Back up all** on the home page to move proposals between devices, and **Import** to load them. Clearing the browser's site data deletes that device's drafts, so back up regularly. If there has been no **Back up all** on a device for 7 days (or ever), the home page shows a reminder with **Back up now**; **Remind me later** hides it for 3 days. Saving a single proposal's file doesn't count as a full backup.
It works on phones, tablets and laptops. On smaller screens the selection becomes a bottom drawer.

### Create a proposal from Excel

**From Excel** on the Proposal Studio home page (or an `.xlsx` chosen with **Import**) turns an estimate spreadsheet into a new proposal.

- **What it reads.**
  - **Items table:** a header row with an item column (Element, Item, Description or Particulars) and at least one of Qty, Rate or Amount; Unit, Notes and Category columns are used when present.
  - **Client details above the table,** as label and value: Client, Contact, Event (e.g. "Hindu Wedding"), Event date(s), Venue, Location, Quotation ref.
  - **Section rows** (a heading with no figures) set the category of the items under them.
  - **Also read:** the co-ordination %, a Grand Total, notes under the table, and a Terms sheet. Items on an "Additional Options" sheet become additional options.
  - **Round trip:** files exported from Proposal Studio convert back unchanged.
- **Nothing is invented.** Anything missing, unclear or contradictory becomes a question, asked only when needed:
  - the client's name, if missing
  - the event type and ceremony style, if the file doesn't name one clearly (or "decide later")
  - the event date, if it can't be read, or could be read two ways (03/04/2027)
  - a catalogue category for sections or items that don't match one
  - items with only an amount: a lump sum (1 × the amount), or enter each quantity
  - a missing quantity or rate (the rate can be "as per actuals")
  - when quantity × rate disagrees with the amount, which one is right
  - rows with figures but no item name: name them or leave them out
  - the co-ordination % and terms, if the file has none
  - whether to keep a quoted Grand Total that differs from the calculated one
  - which sheet to use, if more than one has items
- **Preview.** Before anything is saved, the dialog shows every value with the cell it came from (or "Your answer"), what wasn't in the file, rows left out, and things to check, such as the file's own total differing from the items. **Create proposal** saves it like an imported one and opens it; **Save as JSON** downloads it in the backup format instead.
- **Files it can't use** get a plain explanation: damaged, empty, password-protected, over 10 MB, not an Excel file, or no items table.
- **Old `.xls` files** (Excel 97–2003) can't be read yet: save them as `.xlsx` in Excel first. Reading them would need the SheetJS library.


## Guests, RSVP, layout and seating

Open **Guests & Seating** from the Dashboard: it lists every wedding (drafts too) with its guests, confirmed headcount and seating, and **Guests**, **Layout** and **Seating** buttons open that wedding's tab. The same three tabs are in each wedding's workspace (**Events** → a wedding). Step-by-step guides: [Guests & RSVP](docs/user-guide/14-guests-rsvp.md) and [Venue layout & seating](docs/user-guide/15-layout-seating.md).

- **Guests:** households with party size, side, group and the functions they're invited to. Add them one by one or paste from Excel or Google Sheets. Cards count who's coming to each function, and **Use confirmed headcount** sets the proposal's guest count from the replies.
- **RSVP Maker:** design the invitation (kasavu, floral, temple or minimal; the couple's names, story, dress code; each function's time, venue, address and Google Maps link) with a live phone preview, then **Create RSVP link** and send it guest by guest. Guests see the designed invitation with a countdown, Get directions and Add to calendar. The **RSVP Maker** app lists every wedding's invitation and its replies. Set a reply-by date and meal choices too. Each guest's **WhatsApp** button opens a message with their personal link. They see only their own invitation and answer per function (coming, not sure or not coming, how many, meal, dietary needs) until the reply-by date. An optional open link lets people who aren't on the list reply with their name and phone. Replies come back when the Guests tab opens. RSVP uses the same server setup as Visualize Proposal (see **Setting up Visualize Proposal**).
- **Layout:** an interactive floor plan per function, drawn to scale in metres. Start from *Reception rounds*, *Banquet long tables* or *Mandap with chair rows* (sized for the guests), a plan saved for the venue, or an empty room. Add tables, chair rows, stage, mandap, dance floor, buffet, bar, DJ, photo booth, entrance, walls and labels by clicking or dragging them onto the plan. It's a canvas editor (Konva): drag tables with smart guides that line them up with their neighbours, resize with eight handles and rotate with a knob while the size, angle and seats show live, and the chairs follow the table's size. A toolbar over the selected table changes seats (− +), rotates 90°, duplicates, locks and deletes; right-click (or press and hold) for copy, paste here and front/back. Undo and redo and keyboard shortcuts. Click a table or any of its chairs to select it; drag across the floor for a selection box (left to right: wholly inside; right to left: touching); Alt-click reaches the item underneath; pan with the Hand tool, Space, the middle button or two fingers. Floor items (dance floor, aisle, stage, mandap) always sit under the furniture, and **☰ Layers** lists every item to select, hide, lock or reorder. A **Realistic** look draws chairs, tablecloths with numbered badges, a chequered dance floor and the mandap's pillars (**Simple** for plain shapes). Tools: metre rulers, a measure tool, a minimap, a grid-of-tables tool, renumbering, and a PNG download of the plan. **3D** (top right) shows the dressed room in WebGL (place settings and centrepieces with candles, Chiavari chairs, a draped stage, a decorated mandap, string lights, a polished floor) in **Evening** or **Day** light with soft shadows and reflections, a soft glow on **High** quality, gliding camera presets, a walk mode, **◎ Showcase** and an HD save-image; in the Seating tab the 3D cushions follow Colour by. Overlaps are outlined in red, and the room panel compares the seats with the guests coming and the venue's capacity. A new plan starts from a **templates gallery** (seven layouts with live previews, including Sadya hall, Reception with dance floor, Engagement and Cocktail & lounge), and **✨ Auto-layout** lays the tables out for the guests while keeping the stage, mandap, dance floor and entrances clear. In the Seating tab, **Colour by** shows the guests' side, group or meal with counts, and the seating PDF adds meals by table. Professional tools: **⛶ Fullscreen** (F), **🗺 Background** (trace the venue's own drawing, an image or PDF page, after setting its scale from one known length), **✓ Checks** (aisles under 1.2 m, less than 0.9 m between tables' chairs, chairs within 1.5 m of the stage or an entrance, a crowded room; planning guidance, not a fire code) and **🖨 Print** to scale (1:50 to 1:500 on A4 or A3, with a scale bar, legend, sizes and counts).
- **Seating:** on the same canvas, drag a household onto a table or a seat (the table lights up as you pass over it), or tap it, then tap a table; hover a seat to see who sits there. **Auto-seat** fills the rest, keeping households and groups together. It flags anyone seated who has since said no, households split over tables and people who lost a seat. **Download seating PDF** prints the floor plan, each table's guests and an A–Z "find your table" list.

Guests, layouts and seating are internal: they never appear on the proposal, PDF or Client Portal the family receives. A duplicated proposal keeps the floor plans but not the guests or seating.

**Floor Plans** (Dashboard → Floor Plans, [guide](docs/user-guide/16-floor-plans.md)): the same editor without a wedding, for a venue's standard layout, a mock-up for a pitch, or practice. Each plan has a name, venue, notes, a simple guest list (no RSVP; everyone is seated) and its layout and seating. **Copy into a wedding** puts the layout on a wedding's function; a wedding's Layout tab can **Save as a floor plan**. **Start the tutorial** opens a practice plan with an 11-step hands-on tutorial that ticks off each step as you do it (also on any Layout tab under **🎓 Tutorial**).

In every layout: a **Counts** panel (tables by size and seats, chairs, rows, zones), **Inventory ▾** for the rental vendor (PDF or Excel: chairs, tables, cloths to the floor, runners, centrepieces, décor), **Tables ▾** to set many tables' seats at once or spread a headcount, exact sizes with **common sizes** per item (mandap 4–8 m, stage, aisle, tables), and more items: aisle runner, pillar, sofa, LED wall, flower stand, welcome desk, gifts table and kids' area.

## Run

Requires Node 20+.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # totals, sign-in, exports, Excel import, references, event dates, venues, settings, guests, layout and seating, screen capture, Visualize Proposal and RSVP security
npm run build      # static site in dist/
npm run preview    # serve the production build locally (http://localhost:4173)
```

## Deploy

`npm run build` produces a static site in `dist/` with relative paths. Upload it to any static host (Netlify, Vercel, Cloudflare Pages, GitHub Pages, an internal web server). Config files in `dist/config/` can be edited on the host afterwards. **Visualize Proposal** also needs the small server API in `api/`, which runs as Vercel Functions. On other hosts everything else works, and Visualize says it can't reach the sharing service. `vercel.json` also sets the site's security headers.

**Vercel:** import the GitHub repository with the **Vite** framework preset, build command `npm run build` and output directory `dist`. Every push to `main` then redeploys automatically. Check under **Deployments** that the latest commit is live before testing.

**Checks before deploy:** GitHub Actions (`.github/workflows/ci.yml`) type-checks, tests and builds every push and pull request to `main`. To stop a broken commit from going live, add the **CI** check as a required check in Vercel's project settings (Deployment Checks), so production waits for it. Alternatively, require it in GitHub's branch protection for `main` and merge changes through pull requests.

## How totals work

- **Sub Total**: included elements (qty × rate) plus upgrades marked *Include*.
- **Event Co-ordination Charges**: Sub Total × co-ordination % (default from `brand.json`).
- **Rounded Off**: the difference when a round Grand Total is quoted.
- **Grand Total**: shown before GST. GST and the total including GST are reference figures.
- *As per actuals* elements, *additional options* and upgrades marked *Offer* are listed separately and **never** added to the Grand Total.

Amounts use Indian digit grouping (₹ 4,41,303.50).

## Sign-in

Event Bridge opens only for the team accounts listed in `src/auth/auth.ts`. There is no sign-up. Passwords are not stored; each entry holds `sha256("parinay-proposals:<email>:<password>")`. Sessions last 12 hours on a device, or until **Sign out**.

Emails are not case-sensitive and passwords are. Stray spaces, invisible characters and full-width look-alikes from phone keyboards are ignored. After 5 wrong attempts, sign-in pauses for 30 seconds.

To add or change an account, compute the value and edit the list, then rebuild:

```bash
node -e "console.log(require('crypto').createHash('sha256').update('parinay-proposals:' + process.argv[1].toLowerCase() + ':' + process.argv[2]).digest('hex'))" name@example.com 'the-password'
```

**Server sign-in:** once Visualize Proposal is set up, the sign-in form checks the email and password **on the server** against `STAFF_ACCOUNTS`, and locks an account for 15 minutes after 5 wrong passwords. The browser list above is used only where the server isn't available. **Keep both lists in step:** an account must be in `STAFF_ACCOUNTS` to sign in, and in `src/auth/auth.ts` to stay signed in after a reload. If a team account is missing from the server list, sign-in says so.

**Limits:** the browser check keeps casual visitors out but is not real security. Short passwords can be guessed offline from the published code. For anything sensitive, put the site behind hosting-level authentication (for example Cloudflare Access or Netlify password protection).

**Switching to server-only sign-in** (recommended once sharing works on the live site): the switch is off until you turn it on. With it on, only the server's `STAFF_ACCOUNTS` can sign in, with no browser-list fallback. The browser list no longer decides who stays signed in; the site asks the server on each visit instead, so the hashes in `src/auth/auth.ts` stop mattering.
1. Finish **Setting up Visualize Proposal** below, with **every** team account in `STAFF_ACCOUNTS`. Use long passwords: the setup script stores only scrypt hashes, which can't be guessed offline the way the browser list can.
2. Check that each person can sign in and open **Visualize Proposal** on the live site.
3. In Vercel → Settings → Environment Variables, add `VITE_SERVER_SIGNIN` = `1` (Production), then redeploy. It's read at build time, so it takes effect only after a new deployment.
4. Later, remove the hashes from `src/auth/auth.ts` in a separate change.

To undo, delete the variable and redeploy. If the server can't be reached while the switch is on, sign-in says it's unavailable; anyone already signed in keeps working with the drafts on their device.

## Updating offerings — no code changes

**Settings page first.** Company details, logo, co-ordination and GST %, the balance due date, terms, categories and catalogue elements can be edited in the app under **Settings** (at the bottom of the sidebar), along with the **Brand look**: the whole app's colours, fonts, corners and spacing, from seven presets, contrast-checked, never shown to clients. They're saved on that device and laid over the files below; **Export settings** and **Import settings** copy them to colleagues' devices, and **Reset to original** goes back. See [Admin setup](docs/user-guide/admin-setup.md).

The files set the defaults for every device. Everything the team sells and the venue directory live in JSON files in `public/config/` (copied as-is to `dist/config/`). Edit them, reload the page — no rebuild needed. If an edit has a mistake, the app shows a list of exactly what to fix instead of loading.

### `catalog.json`

| List | Fields |
|---|---|
| `eventTypes` | `id`, `label`, `blurb`, `image` |
| `ceremonyStyles` | `id`, `label`, `blurb`, `image` |
| `categories` | `id`, `label`, `order` (sections on the proposal, in this order) |
| `elements` | see below |

An element:

```json
{
  "id": "nikah-stage",
  "name": "Nikah stage with sheer drapes and lanterns",
  "category": "decor",
  "unit": "lump sum",
  "defaultQty": 1,
  "defaultPrice": 70000,
  "description": "Optional short line shown under the name",
  "eventTypes": ["wedding"],
  "ceremonyStyles": ["muslim"],
  "upgrades": [{ "id": "led-wall", "name": "LED wall backdrop", "price": 45000 }]
}
```

- `eventTypes` / `ceremonyStyles`: which occasions the element is suggested for. Use `["*"]` for all.
- `defaultPrice: null` means **as per actuals** (shown but not added to the total).
- `upgrades` are optional; for each one the salesperson chooses *No*, *Offer* (listed under Additional Options) or *Include* (added to the price).
- `id`s must be unique and should not be changed once proposals use them.

**Add a ceremony style** (e.g. Sikh): add `{ "id": "sikh", "label": "Sikh", "blurb": "…", "image": "…" }` to `ceremonyStyles`, then add `"sikh"` to the `ceremonyStyles` of the elements that apply (elements with `["*"]` already include it).

### `brand.json`

Company name, logo (`images/parinay-logo-gold.png`, a transparent gold PNG used in the app and embedded in the Excel and PDF files), address, GSTIN, point of contact, default co-ordination %, GST %, colours used in the Excel file, and the standard terms.

### `venues.json`

The venue directory. `venueTypes` lists the filter types (`hotel`, `resort`, `venue`). Each venue has `id`, `name`, `type`, `area`, `city`, and optionally `aka`, `address`, `stars` (1–5), `phone`, `website`, `gallery` (link to the venue's own photos), `featured`, `description`, `photo`, `photoIsRepresentative`, `photoCredit`, `features`, `verification` and `sources`. It also has `spaces`: a list of `{ name, size?, capacity?, note? }`.

**Taj Green Cove, Kovalam** is `featured`: it's listed first and shown as a large card above the grid. Only one venue can be featured.

All 29 venues were researched online on 4 November 2026, using official sites first, then Kerala Tourism and reputable listings. Each one has a short description, its address and phone where published, its event spaces and capacities, and its sources. Where sources disagree, the venue's `verification` note says so. Six names from the team's list (Gardenia, SS Pooja, Royal Palace, Chinnus, Diya Gardens and Sunrise Resort, Kovalam) couldn't be found online, so they carry only the original name and area, marked as unconfirmed. **Confirm names, addresses, star ratings and capacities with each venue before quoting them.**

**Photos:**
- **Real venues only.** A photo is shown only if it is of the actual venue and freely licensed: Taj Green Cove's infinity pool and The Leela's Charles Correa building, both from Wikimedia Commons.
- **Credits.** Each photo needs a `photoCredit` with the photographer, licence and source page. The card and the details show the credit, and the app refuses to load a photo without one.
- **No copying official photos.** Venues' official and listing-site photos are copyrighted, so they aren't copied in. Link them with `gallery` instead, or add one when the venue gives permission.
- **No photo.** Other venues show a monogram in the same size and style as a photo.
- **Alt text.** `photoAlt` describes what the photo shows, for screen readers.
- **Search, 4 November 2026.** Every venue was searched for on Openverse (Creative Commons photos from Flickr, Wikimedia and others) and Wikimedia Commons, under its name and common variants. Only photos that show the actual venue and allow commercial use were accepted: CC BY, CC BY-SA, CC0 or public domain, not "NonCommercial" or "NoDerivatives". Only Taj Green Cove and The Leela had one. Rejected along the way:
  - two Poovar sunset photos with no evidence they were taken at the resort
  - Poovar Island Resort photos licensed for non-commercial use only
  - a Hotel Hycinth photo of a plate of food
  - a Veli "Tourist Facilitation Centre" that isn't the 2024 convention centre
  - photos of same-named places elsewhere: the Lake Palace in Udaipur, Sunrise and Crystal venues abroad
- **Adding the team's own photos** (the quickest way to fill the gaps):
  1. Save a landscape photo the team took, or one a venue has given written permission for, as `public/images/venues/<venue id>.jpg`, about 1280 px wide.
  2. Set `"photo": "images/venues/<venue id>.jpg"`, `"photoIsRepresentative": false`, a `photoAlt`, and a `photoCredit` (for example `{ "author": "Parinay Weddings", "license": "Own photo", "source": "<the venue's website>" }`).

### Logo and look

The gold crest at `public/images/parinay-logo-gold.png` appears on the sign-in page, home page, top bar, proposal preview, and the Excel and PDF files. To replace it, swap the file, or point `logo` in `brand.json` at a new transparent PNG. The six themes (Dark, the default, and Parinay's antique gold on ivory and espresso among them), the fonts (Cinzel, Cormorant Garamond, Pinyon Script) and the Sans/Mono font modes are all defined in `src/styles/tokens.css`.

The couple photo at `src/assets/_JKN4027.webp` is the site's background, softly tinted to match the current theme (the Dashboard sits on a plain surface instead), To use a different photo, replace that file and keep the same name, or change both references: the two `url(...)`s in `src/styles/app.css` (the "Site background photo" block and the "Refinement" block). Then rebuild. A landscape WebP or JPEG under about 200 KB keeps pages fast.

The team's own photos in `src/assets/` appear elsewhere: the seaside mandap (`AMU02986.webp`) behind the Proposal Studio heading, the jasmine canopy (`AMU02965.webp`) beside the sign-in form, and the bride at a stone doorway (`JK_05098.webp`) as the landing page's main photo. The landing page also shows the canopy, the mandap and `_JKN4027.webp` in a mosaic. Several carry the photographer's credit in the image, so they're framed at their own proportions; don't crop them.

### Images

The sample photos are hot-linked from Unsplash, so they need an internet connection. To use your own, drop files into `public/images/` and set e.g. `"image": "images/hindu-wedding.jpg"`. A soft neutral background is shown if an image is missing.

## Exports

On the review step, **Export to Excel** downloads the workbook. The ▾ next to it opens a menu with **Excel workbook** and **PDF document**. Both files are built in the browser, carry the quotation reference, and are named `Proposal_<Client>_<Style>_<Event>_<Date>.xlsx` / `.pdf`.

### Excel workbook

Three tabs:

- **Proposal**: event details, items by section, live formulas for Amount, Sub Total, co-ordination (% in its own cell), Rounded Off (yellow input), Grand Total, plus GST and total-incl.-GST reference rows. Set up for A4, fit to width.
- **Additional Options**: optional items and offered upgrades with their total (never part of the Grand Total).
- **Terms**: terms & conditions and point of contact.

The workbook stores calculated values alongside the formulas, so totals display correctly even before Excel recalculates.

### PDF document

An A4, client-ready PDF:
- the crest, event title and quotation reference
- client details
- items by section, with notes and included upgrades
- totals, with GST for reference
- additional options, marked as not included
- terms, point of contact and page numbers

The text stays sharp and searchable. pdfmake's bundled Roboto font includes the ₹ sign.

## Visualize Proposal

Share a finished proposal with a client as a private page instead of an attachment.

**For the team:** choose the **Visualize Proposal** tile on the Dashboard.
1. Drop in a PDF or `.xlsx` file (up to 4 MB; PDFs up to 30 pages).
2. Enter the client's name and a title.
3. Choose a password (or tap **Generate**) and how long the link lasts: 7, 30 or 90 days.
4. **Create private link** gives you the link and the password. Send them **separately**, for example the link by email and the password by WhatsApp.

**Straight from Proposal Studio:** on the Review step, **Send it to the client** creates the private link in one go, as a **web page** in the theme you chose or as the **PDF**, with the client's name, a title and a strong password filled in. The proposal is then marked **Sent** (unless it's already accepted or lost). A web page shows in the list as **WEB**. The client sees it in your chosen theme, whatever theme their browser uses for the rest of the site.

The list shows each share's status, views and when it was last opened, and the client's answer. **Copy link** copies it again; **Revoke** ends access immediately and deletes the file.

**For the client:** they open the link (or **Open a shared proposal** on the landing page), enter the password, and read it in the browser.
- **PDF:** watermarked page images.
- **Excel:** a read-only table with sheet tabs.
- **Session:** lasts up to 2 hours, or 30 minutes idle. **Sign out** ends it.
- **Their answer:** at the end of the proposal (or **Respond** in the top bar) they can **Approve proposal** or **Request changes** with a short note (up to 1,000 characters). A later answer replaces the earlier one. The team sees it in the Visualize list, and on the proposal's card in Proposal Studio when it was shared from there, which then offers **Mark accepted**.

### How it's protected

| | |
|---|---|
| **Links** | A 256-bit random code after `#/view/`. It can't be guessed, and browsers don't send it to servers or in referrers. Only a keyed hash of it is stored. |
| **Passwords** | Stored as scrypt hashes. A link locks for 15 minutes after 5 wrong passwords, each network gets 30 attempts an hour, and failures are slowed down. Unknown, wrong, expired and revoked links all get the same message, so nothing can be probed. |
| **Server checks** | Every request for a proposal or page image checks, on the server, a valid HttpOnly viewer session for *that* share, and that the share isn't expired or revoked. Staff actions need a server-side staff session. Requests that change anything must come from the site itself. |
| **Files** | Kept in a **private** Vercel Blob store and **encrypted with AES-256-GCM** with a key only the server has. The original file is never sent to a client. PDFs become watermarked page images on the server; Excel files become a values-only grid with no formulas. |
| **Browser** | No-store caching, a strict Content-Security-Policy, and the site can't be framed by others. |
| **Viewer** | No download links or `<img>` elements (pages are drawn on a canvas). Right-click, dragging, selection and copy are blocked. Ctrl/⌘+P and Ctrl/⌘+S are intercepted, and printing produces a blank page. |
| **Screen capture** | When a screenshot shortcut reaches the page, a **"Screen capture blocked"** popup appears (like WhatsApp's), the proposal blanks for about 2 seconds, and the clipboard copy is replaced. When the window loses focus or the client switches apps, the proposal is hidden until they come back. See the table below for what each platform allows. |

### What can't be prevented

These are limits of every website, not of this app:
- **Screenshots and screen recording.** Browsers give web pages no screenshot event on any platform; only installed apps get one. What Event Bridge does on each:

  | Platform | What a web page can do | What Event Bridge does |
  |---|---|---|
  | **Windows** | Sees the **Print Screen** key; can't see Win+Shift+S, the Snipping Tool, the Game Bar or other capture apps, but notices the window losing focus | Print Screen → popup, page blanked, clipboard copy replaced. Snipping Tool and similar → proposal hidden while the window isn't active |
  | **macOS** | Sometimes sees ⌘⇧3 / ⌘⇧4 / ⌘⇧5 before the system takes over | When seen → popup and page blanked. Otherwise the proposal is hidden when focus moves away |
  | **Android** | Nothing: the browser isn't told about screenshots, and pages can't use Android's "secure window" flag | Proposal hidden when the client switches apps; no popup is possible |
  | **iOS / iPadOS** | Nothing: Safari doesn't pass on iOS's screenshot or screen-recording notices | Same as Android |

  Real blocking or detection needs installed apps: Android's secure-window flag blocks screenshots outright, iOS can detect screenshots and recording (but not block screenshots), and a Windows desktop app can exclude its window from captures. A phone camera can't be stopped by anything. The watermark with the client's name stays the main deterrent.
- Someone using the browser's **developer tools** can save the page images or Excel values while they're displayed. Nothing beyond what's on screen is ever sent.
- **Print blocking is best effort:** shortcuts are intercepted and print output is blanked, but browser menus and extensions can't be fully controlled.
- **A client can pass on the link and password.** Expiry, revocation, view counts and the watermark limit the damage.

### Setting up Visualize Proposal

It runs on Vercel's free Hobby plan at a sales team's volume: Blob 1 GB, with 10,000 reads and 2,000 writes a month; Upstash Redis 500K commands a month. Vercel's terms limit Hobby to non-commercial use, so a business should use Pro.

1. **Private file store.** In Vercel → your project → **Storage** → **Create** → **Blob**, set access to **Private**, and connect it to the project (Production).
2. **Redis.** In **Storage** → **Create** → **Upstash for Redis**, choose the Free plan and the Mumbai region. When connecting it, set the **environment variable prefix to `VIZ`**. This avoids the "REDIS_URL already exists" error if the project already has a Redis variable. Then add the variable `VISUALIZE_REDIS_PREFIX` = `VIZ`. (Without a prefix, the standard `KV_REST_API_*` / `UPSTASH_REDIS_REST_*` names work too.)
3. **Secrets and staff accounts.** Run the setup script, type each staff email and password at the hidden prompt, and add the three printed values (`SESSION_SECRET`, `FILE_ENCRYPTION_KEY`, `STAFF_ACCOUNTS`) under **Settings → Environment Variables** (Production). Add **all** team accounts. **Keep `FILE_ENCRYPTION_KEY` safe:** changing it makes every shared file unreadable.
   ```bash
   node scripts/visualize-setup.mjs
   ```
4. **Redeploy** (Deployments → ⋯ → Redeploy), then sign in, upload a test file, and open the link in a private window.

Until step 3 is done, Visualize Proposal and RSVP links say they aren't set up, and sign-in keeps using the browser list. The same storage holds RSVP links and replies; guests' names and replies are encrypted like shared files.

**Trying it locally:** run `node scripts/visualize-setup.mjs --dev`. It writes a gitignored `.env.local` that keeps files and sessions in memory. Then `npm run dev` serves the API too.

## Experience Collection

`#/experience` (Sales group, and a Dashboard tile) rebuilds the team's brochure *The Experience Collection* — 55 live counters, ateliers and keepsake stations in seven chapters — as one compact page in the brochure's colours and type: an opening band, a sticky chapter bar and each experience as a card with its photos. **Preview the collection** shows it; **Send & responses** creates a private link through the same sharing service as Visualize Proposal (share kind `experience`), but with no password: whoever has the link opens it straight away (`POST /api/view/unlock` with `open: true`, which only experience links accept; proposal links keep their passwords). The client taps **Add to my selection** and adds a note to any experience, and **My selection** lists their picks; their choices save to the server as they go (encrypted, like portal answers) and appear under **See choices**, with **Copy as text**. Right-click, dragging, copying, printing and screenshot keys are blocked as in the client viewer.

- Wording and layout: `public/config/experiences.json` (no rebuild needed). Each experience has a `layout` (`one`, `two`, `three`, `four`, or `tall-one`/`tall-three` for a full page) and that many `photos`.
- Photos: `public/images/experience/`, pulled out of the brochure PDF once with `node scripts/experience-images.mjs <brochure.pdf> <out dir>` (WebP, at most 1400 px). The PDF itself isn't kept in the repository. The photos are public site files, like the other site images; the client's choices are what the password protects.

## Shower Games

`#/games` (Sales group, and a Dashboard tile) rebuilds the team's brochure *Let the Games Begin* — 31 bridal shower games and activities in five chapters — the same way: an opening band, "six easy picks" with a strip that fills as the client picks from each chapter, a sticky chapter bar with an energy filter, a card per game (How to play folded away), then the brochure's sample cards, two-hour run of show and how-we-run-it notes. Links are share kind `games`, open with the link alone like `experience`, and their picks save and show under **See choices** in the same way. The games live in `public/config/games.json` (no photos: the brochure is drawn with emoji). The staff page and the client's save bar and drawer are shared with the Experience Collection (`src/components/picks/`).

## Food Seating

`#/food-seating` (Weddings group, and a Dashboard tile) is one long table that staff design and a client fills with names on a private link. The designer sets a name, 2–60 seats, chairs at the ends, a look, cloth and runner colours, flowers, chairs, floor and light, with a live 2D or 3D view; a sent table can be redesigned later on the same link. The client types a guest's name beside each chair, or taps a chair in 3D. Links are share kind `food-seating` and open with the link alone, like `experience` and `games`; the names save as the client types, encrypted on the share, and show under **See seating**. **Find my seat** is a second, look-up-only link with a printable QR poster: a guest types their name and their chair lights up. The rules are in `src/lib/foodSeating.ts` (mirrored by `server/foodSeating.ts`) and the screens in `src/components/food/`.

## Project layout

| Path | What's there |
|---|---|
| `public/config/` | `catalog.json`, `brand.json` and `venues.json` (offerings, branding, venue directory), plus `checklists.json`, `questionnaires.json`, `packages.json` and an optional `vendors.json`: all editable without a rebuild |
| `public/images/` | logo, favicon, your own photos |
| `src/assets/` | the site background and the team photos used on the landing page, Proposal Studio home and sign-in, bundled into the build |
| `src/site.ts` | the site's name (Event Bridge) and tagline |
| `src/pages/` | `Landing` (the public entry), `Login`, `Dashboard` (the hub), `Events` (events and each wedding's workspace), `Home` (Proposal Studio's saved proposals, import and **From Excel**), `Builder` (the four-step wizard), `Crm`, `Tasks`, `Vendors`, `Questionnaires`, `Portal` (client portals), `Expenses`, `Venues` (Venue Directory), `Visualize` (staff sharing), `Settings` (company settings), `Help`, `ClientView` (the client's password gate, viewer and portal), `Rsvp` (a guest's RSVP page) |
| `api/` | Vercel Functions for Visualize Proposal, client portals and RSVP: staff sign-in, shares, client viewing, answers, RSVP links (`api/staff/rsvp`) and guests' replies (`api/rsvp`) |
| `server/` | the code behind them: sessions, rate limits, encryption, storage, PDF and Excel rendering, and their tests |
| `scripts/` | `visualize-setup.mjs`: generates the secrets and hashes staff passwords |
| `src/components/` | the app frame (`AppShell`), page headers, the landing header (`SiteNav`), Wedding Quest (`Quest`), the checklist, questionnaire form, client portal, guest list, the floor-plan editor and seating board (`LayoutEditor`, `SeatingBoard`, `layout/`), the setup checklist and empty states, expense and advance dialogs, the Excel import dialog, preview, element cards, line editor, totals panel and other UI pieces |
| `src/eventflow/` | Event Flow as a standalone module (own logic, state, styles and UI; imports nothing from the rest of the app) |
| `src/integrations/eventflow/` | the only link between Event Flow and Event Bridge: weddings, payments, sign-offs and the step screens |
| `src/lib/` | the rules, all tested: totals, ₹ formatting, exports and Excel import, quotation references, venues, dashboard figures, events, checklists, CRM, tasks, vendors, questionnaires, portals, guests and RSVP, floor plans and seating, company settings, plans and pricing, expenses and advances, the calendar, Wedding Quest, the Visualize API client and screen-capture handling |
| `src/state/` | what's kept on this device: proposals, CRM leads, team tasks, vendors, questionnaires, company settings, saved venue plans, expenses (IndexedDB), theme and font |
| `src/auth/` | allow-listed accounts and the 12-hour session |
| `src/config/` | loading and validating the JSON config |
| `src/styles/` | design tokens, the hand-written styles (`app.css`) and Tailwind v4 utilities mapped to the theme tokens (`tailwind.css`) |
| `docs/` | the [user guide](docs/user-guide/README.md) for every app and the [product plan](docs/PRODUCT_PLAN.md) (pricing tiers and roadmap) |

Built with Vite, React 18, TypeScript, Tailwind CSS 4, Konva (the floor-plan canvas), three.js with @react-three/fiber (the 3D view), ExcelJS, pdfmake and Vitest; Visualize Proposal adds Vercel Functions, a private Vercel Blob store, Upstash Redis, pdf.js and @napi-rs/canvas. Guidance for AI coding assistants is in `CLAUDE.md`.
