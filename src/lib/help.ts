// The Help page's content: how to use each app, written for planners. Pure data, so the test can check that
// every app on the Dashboard has a guide. When you add an app to APPS, add its topic here too (with a figure from
// src/components/help/figures.tsx when the app has a screen worth drawing, and its keyboard shortcuts).
import { APPS, type AppItem, type IconName } from "./nav";

export interface HelpFaq {
  q: string;
  a: string;
}

export interface HelpShortcut {
  keys: string;
  does: string;
}

/** the drawn illustrations (src/components/help/figures.tsx); their numbered callouts match the topic's steps */
export const FIGURES = ["dashboard", "studio", "share", "events", "guests", "layout", "seating", "expenses", "portal", "crm", "invite", "flow", "vendor-manager"] as const;
export type FigureId = (typeof FIGURES)[number];

export type HelpGroup = "start" | "apps" | "more";
export const GROUPS: { id: HelpGroup; label: string }[] = [
  { id: "start", label: "Getting started" },
  { id: "apps", label: "Apps" },
  { id: "more", label: "More" },
];

export interface HelpTopic {
  id: string;
  title: string;
  icon: IconName;
  group: HelpGroup;
  summary: string;
  steps: string[];
  tips?: string[];
  faqs?: HelpFaq[];
  shortcuts?: HelpShortcut[];
  figure?: FigureId;
  /** other topics worth reading next */
  related?: string[];
  /** where "Open <title>" goes; none for general topics */
  href?: string;
}

type AppGuide = Omit<HelpTopic, "id" | "title" | "icon" | "href" | "group">;

/** An app's topic takes its id, name, icon and address from the Dashboard's own list, so they can't drift. */
function app(id: AppItem["id"], guide: AppGuide): HelpTopic {
  const a = APPS.find((x) => x.id === id);
  if (!a) throw new Error(`No app "${id}" in APPS`);
  return { id: a.id, title: a.label, icon: a.icon, href: a.href, group: "apps", ...guide };
}

export const HELP: HelpTopic[] = [
  {
    id: "start",
    title: "Getting started",
    icon: "home",
    group: "start",
    related: ["dashboard", "data", "shortcuts"],
    summary: "Sign in, find your way with the sidebar and search, and keep your work safe.",
    steps: [
      "Sign in with your team account. You land on the Dashboard, the starting point for everything.",
      "The sidebar on the left has every app, grouped as Weddings, Sales and Operations, with Home at the top and Help and Settings at the bottom. Fold the sidebar shrinks it to icons; on a tablet, ☰ in the top bar slides it in.",
      "The top bar has Search (Ctrl+K), the theme and font buttons, your account and Sign out.",
      "Your proposals, enquiries, vendors and tasks are saved in this browser automatically as you work.",
      "Back them up: on the Proposal Studio home, Back up all downloads a file you can Import on another device. A reminder appears if you haven't backed up for 7 days.",
    ],
    tips: [
      "The theme button switches between Our brand (once your company has made one in Settings → Brand look), Dark, Parinay, Solarized Light, Solarized Dark, Nord and White; Aa cycles the font. Both are remembered on this device.",
      "The full manual, the admin & setup guide and the developer guide are under Documentation (#/docs), also linked from the Help page.",
      "Clearing the browser's site data deletes this device's work, so back up regularly.",
      "Each office app (CRM, Tasks, Vendors, Questionnaires) has its own Export and Import.",
      "Every app page has a ? button next to its title: it opens that app's guide beside your work, without leaving the page.",
      "Press Ctrl+K (⌘K on a Mac), or Search in the top bar, to jump to any wedding, client, vendor, task, floor plan, app or help step.",
      "On a phone, the bar along the bottom has Home, Events, Studio, Expenses and Search.",
      "Deleting something reversible (a guest, a proposal, an enquiry, a vendor, a task, a payment…) happens at once, with Undo in the message at the bottom of the screen for a few seconds.",
      "Ctrl+K also does things: New proposal, Record an expense, New enquiry, New floor plan, Add a task and Add a vendor open their form straight away.",
      "Saved on this device, in the top bar, says when you last backed up and turns into Back up after a week; Back up all proposals is right there.",
      "Wedding Quest's log has Hide this button, and the button hides itself once every quest is done; Show Wedding Quest on the Help page brings it back.",
    ],
  },
  {
    id: "dashboard",
    title: "The Dashboard",
    icon: "home",
    group: "start",
    href: "#/dashboard",
    figure: "dashboard",
    related: ["events", "expenses", "crm"],
    summary: "Your starting point: every app, today's figures, what's coming up and what needs you.",
    steps: [
      "The apps bar along the top opens each app: Events, Guests & Seating, Floor Plans, Proposal Studio, CRM, Tasks and the rest.",
      "Four figures sum up the business: upcoming events, proposals awaiting a decision, money received this month and how many things need attention.",
      "Upcoming events shows the next weddings as a list, or switch to the month calendar and step through the months with the arrows.",
      "Needs attention gathers overdue payments, overdue tasks, proposals and enquiries to follow up, payments due soon and questionnaires the family hasn't answered. Each line opens the right place.",
      "Below are the pipeline (draft, sent, accepted and their values), what's selling, and this month's spending, with Add expense for a quick entry.",
    ],
    tips: [
      "The Today strip at the top shows the next event with its countdown, how many things need you, what's been received this week and the functions in the next seven days.",
      "The setup checklist helps a new team set up: company settings, the catalogue, a first enquiry, a proposal and a share. Hide it once you're done.",
      "To try Event Bridge before using it for real, press Try with a sample wedding on the setup card: it adds one wedding with guests, payments, floor plans, enquiries, vendors and expenses. Remove sample data takes out only those.",
      "Client names open the wedding's workspace under Events.",
    ],
  },
  app("events", {
    summary: "Every wedding in play, each with its own workspace for the checklist, coordination, payments and expenses.",
    steps: [
      "Open Events in the sidebar. Accepted proposals and anything with a date appear here.",
      "Switch between Upcoming, Past and All, or search by client. Each row shows a countdown and checklist progress.",
      "Open a wedding to reach its workspace, with tabs: Overview, Guests, Layout, Seating, Checklist, Coordination, Day-of, Questionnaires, Payments, Expenses and Proposal.",
      "Checklist: Start the checklist fills it from the team's list, each task due a set number of days before the first event date. Tick tasks off, or use the Board to move them between To do, Doing and Done.",
      "Coordination: fill in the On-Site Event Coordination sheet for each function (contacts, team, hostesses, timeline, readiness, issue log) and Export PDF to print it.",
      "Day-of: the run of show for each function. In Plan, add items with a time, how long they take, where, the vendors involved, an owner and who else may see them (or Build from coordination sheet). On the day, Live shows what's on now, next and later: Start, Done, and Delay… moves one item or everything after it, then offers WhatsApp messages for the vendors affected.",
      "Payments: record what the family has paid and download receipts. Expenses: the event's spending ledger.",
      "Guests, Layout and Seating hold the guest list with RSVP, each function's floor plan and who sits where; Questionnaires holds what you've sent the family and their answers.",
    ],
    tips: [
      "The checklist, the coordination sheet and the day-of timeline are internal: they never appear on anything the client sees.",
      "Overview has WhatsApp for the client and checks the guest count against the venue's capacity.",
      "The ? button on a workspace tab opens the guide for that tab: Guests, Layout and Seating open the guest and floor plan guides.",
    ],
    faqs: [
      { q: "How do payment milestones work?", a: "Unless you set your own plan, 70% is due on booking and 30% a week before the first event date, as shares of the total including GST. Payments you record are applied to the milestones in order, and each one gets a numbered receipt." },
      { q: "Can the family see the checklist?", a: "Only the tasks marked for the family, and only through their client portal. The team's tasks, the coordination sheet and the expenses stay internal." },
      { q: "How do I delete an event completely?", a: "Delete event… in the wedding's workspace removes it with everything connected: the proposal, guests and RSVP replies, floor plans and seating, checklist, payments, expenses and advances, the CRM enquiry it came from and its team tasks, and it turns off its RSVP link and shared pages. Clean sheet… on the Events page does the same for every event. Both ask for the master password, and neither can be undone." },
    ],
    figure: "events",
    related: ["guests", "layout", "expenses", "portal"],
  }),
  app("flow", {
    summary: "Every wedding you sold as a board: the whole path from booking to thank-you, with the one step to do now picked out.",
    steps: [
      "Open Event Flow from the menu. Mine lists the weddings you sold (and any nobody has picked up yet), with what needs you now first; late steps say so in red. New flow starts one for any other event, from a template.",
      "Open a wedding. Each stage is a column and each card a step. The step to do now is highlighted, and its panel is open with the main action at the top. WhatsApp opens with each message ready; you press Send.",
      "Add a step with + Add step in any stage: type, press Enter, and keep going. Click a card to change its title, due date, who does it, what it waits for and notes; everything saves as you type.",
      "Rearrange by dragging a card. Connect two steps by dragging from the circle on a card's right edge to the step that should wait for it.",
      "On the day: see what's on now and next from the Day-of timeline. Use Client asked for something to add an extra to the bill with the client's OK, Something went wrong to tell ops and log it, Got paid to record a payment, and the sign-off at the end of each function.",
      "Wrap up: send the final bill, collect the rest, follow up every problem, say thank you and ask for a review, and ask about referrals. When everything is done, the wedding closes.",
    ],
    tips: [
      "Steps tick themselves when the app can see they're done: a payment recorded, a questionnaire sent, every function signed off.",
      "Can't do a step yet? I can't do this yet asks why and when to remind you, so nothing is skipped silently.",
      "Flow options → Save as a template keeps your stages, steps and connections for the next event. Back to the standard steps undoes your changes to a wedding's steps.",
      "An extra with no rate can't be added without a reason, and the final bill can't go out until it has one.",
      "Covering for a colleague? Put their sign-in email under Flow options → Covered on the day by, and the wedding shows under their Mine too.",
    ],
    shortcuts: [
      { keys: "Alt + ↑ / ↓", does: "Move the focused step within its stage" },
      { keys: "Alt + ← / →", does: "Move the focused step to another stage" },
      { keys: "Delete", does: "Delete the focused step (with Undo)" },
    ],
    faqs: [
      { q: "Who sees Event Flow?", a: "Only the team. The promises, problems and sign-offs never reach the family's page, portal or exports." },
      { q: "Can I change the times on the day?", a: "Not here: ops runs the timeline in the wedding's Day-of tab. When they move something, you see a Times changed note with a Tell the client button." },
      { q: "What does missed mean?", a: "A before-the-event step nobody finished by the first event date. It stays on the board so you can see it, but it no longer holds anything up." },
      { q: "Can I delete a standard step?", a: "Yes, and Undo or + Add step brings it back. A wedding still won't close while money is owed or a problem has no answer; the board says which and offers the step back." },
    ],
    figure: "flow",
    related: ["events", "studio", "crm"],
  }),
  app("studio", {
    summary: "Build a tailored proposal, review it as the client will see it, and send it as a web page, PDF or Excel file.",
    steps: [
      "Choose New proposal (on the Dashboard or the Studio home), or Start from a package, or From Excel to convert an estimate spreadsheet.",
      "Client & event: enter the client, one or more event dates (+ Add date for multi-day celebrations), contact, venue, guests and budget. Add functions such as Haldi, Sangeet or Reception if the celebration has several.",
      "Occasion: pick the event type (Wedding, Engagement, Reception) and ceremony style (Hindu, Christian, Muslim).",
      "Elements: add items from the catalogue. For each, set qty, rate (or as per actuals), notes, upgrades, and whether it's an additional option. Follow the guest count sets the quantity from the guests.",
      "Review: check the branded preview, set the co-ordination %, round off the Grand Total, and edit notes and terms. The side column has payments, margin and Save as a package.",
      "Send it: create a private web page or PDF link with a password, or Download PDF / Export to Excel to send yourself. Mark the status Sent, Accepted or Lost as things move.",
    ],
    tips: [
      "Drafts save as you type. The quotation reference is created automatically and can't be edited.",
      "The budget bar under the totals suggests cheaper swaps from the same category when you're over budget.",
      "Internal costs and margin are for the team only and are never shown to the client or exported.",
      "Duplicate a proposal to start a new one from it; the copy starts as a draft.",
    ],
    faqs: [
      { q: "Why isn't an additional option in the Grand Total?", a: "Additional options, upgrades marked Offer and as-per-actuals items are listed separately so the family can choose them. They are never added to the Grand Total." },
      { q: "What does \"as per actuals\" mean?", a: "The item has no fixed rate: it will be charged at what it actually costs. It adds nothing to the Sub Total and is listed under its own heading." },
      { q: "Is GST included in the Grand Total?", a: "No. The Grand Total is before GST. GST and the total including GST are shown as reference figures, and payment milestones are shares of the total including GST." },
      { q: "From Excel asks me questions. Why?", a: "It never guesses. When a quantity, rate or category in the spreadsheet is missing, unclear or contradicts itself, it asks you; you can also decide later or leave a row out. Every value in the result shows which cell it came from." },
      { q: "What's a package?", a: "A ready-made proposal for a common booking. Save as a package keeps the current lines (without your costs); Start from a package begins a new proposal from it with a fresh reference." },
    ],
    figure: "studio",
    related: ["visualize", "portal", "settings"],
  }),
  app("crm", {
    summary: "Track enquiries from the first message to a booking, and see every client behind your proposals.",
    steps: [
      "Add an enquiry: where it came from, the occasion, date, guests, budget and venue in mind.",
      "Move it through the stages: New, Contacted, Meeting, Proposal sent, Won or Lost (with a reason).",
      "Set a next follow-up date, and log calls, meetings, WhatsApp messages and notes as you go.",
      "Create proposal opens a new proposal filled in from the enquiry. The enquiry then follows it: sent, accepted (Won) or lost.",
    ],
    tips: [
      "Board, List and Clients views: List puts follow-ups first, Clients lists everyone behind your proposals, one per mobile number.",
      "Follow-ups due also show on the Dashboard under Needs attention.",
    ],
    figure: "crm",
    related: ["studio", "dashboard"],
  }),
  app("tasks", {
    summary: "The team's own tasks and every wedding's checklist in one place.",
    steps: [
      "Add a team task with a due date, who's doing it, an optional event, priority and notes.",
      "Filter by Mine, Whole team or Family's, and by event.",
      "Work from the list (Overdue, This week, Later, Done), the board, or the calendar.",
      "Tick a checklist task here and it's ticked in the wedding's workspace too.",
    ],
    tips: ["Overdue tasks also show on the Dashboard under Needs attention."],
    related: ["events"],
  }),
  app("vendors", {
    summary: "The rolodex: who to call, what they charge and what you've paid them.",
    steps: [
      "Add a vendor: category, contact, phone, UPI ID, area, prices, a 1–5 rating, tags and notes.",
      "Search, or filter by category and area, to find who you need.",
      "Use WhatsApp or Call on a card to get in touch.",
      "Each card shows what's been paid to that vendor across events, taken from your expenses.",
    ],
    tips: ["When you record an expense, the payee field suggests names from the rolodex."],
    related: ["expenses"],
  }),
  app("vendor-manager", {
    summary: "A vendor coordination checklist for each event: what's needed, who supplies it, and how each call went. Not tied to a proposal.",
    steps: [
      "Press New checklist and fill in the event details: name, location, date and coordinator (Event details changes them later).",
      "Paste a list: one item per line, like “5 Long Table” or “Swathi Sounds + 2 Cordless + DJ config”. The number becomes the quantity, the part before + becomes the vendor, and the category is a guess; check the preview, fix anything, then Add. Or start from the usual items in ten categories, or + Add item.",
      "Pick an item to open its panel: the vendor's name (suggested from the Vendors rolodex, which fills in the phone), Call and WhatsApp.",
      "After the call, tap how it went: Confirmed, Call back, No answer or Declined. Call back and No answer set a follow-up date (tomorrow, which you can change). The same tap can cover the vendor's other open items, and every call goes into the item's activity.",
      "Use To call, Follow-up, Confirmed and All, the search and the team member filter to see what's left; the line at the top counts confirmed, to call, follow-ups and overdue.",
      "Download Excel to share it: colleagues get the event details, Called?, Follow-up and Confirmation columns with dropdowns, filters on every column, colour-coded sections and a summary that updates as they fill it in.",
    ],
    tips: [
      "↑ and ↓ move through the list and Enter opens an item; on a phone the panel opens from the bottom and ☎ calls straight from the list.",
      "A vendor's name and phone are shared by everything they supply: change them once.",
      "Duplicate copies a checklist for the next event with the same items and suppliers, clearing calls and notes.",
      "Leave unknown quantities blank. Remove this item (in the panel) has Undo.",
      "Checklists are saved on this device; Export and Import move them to another.",
    ],
    figure: "vendor-manager",
    related: ["vendors", "tasks"],
  }),
  app("questionnaires", {
    summary: "Build a set of questions once, send it to a wedding, and keep the family's answers.",
    steps: [
      "Create a questionnaire, or start from the team's planning questionnaire.",
      "Add questions: short answer, paragraph, one or several choices, date, number or yes/no. Mark any as required and add hints.",
      "Under Send to a wedding, pick the event.",
      "The family answers in their client portal, or you can fill answers in from a call in the event's Questionnaires tab.",
    ],
    tips: ["Questionnaires the family hasn't answered show on the Dashboard under Needs attention."],
    related: ["portal", "events"],
  }),
  app("portal", {
    summary: "Give each family a private, password-protected page with their proposal, to-dos, payments and questionnaires.",
    steps: [
      "Open Client Portal and pick a wedding.",
      "Create portal gives you a link and a password. Send them separately, for example the link by email and the password by WhatsApp.",
      "The family can approve the proposal or ask for changes, tick their to-dos, see the payment schedule and answer questionnaires.",
      "Update portal sends them the latest on the same link and password. Turn off ends access.",
    ],
    tips: [
      "Their answers come back into the wedding when you open the Portal page or the event.",
      "The portal never shows your costs, the family's budget or the team's own tasks.",
    ],
    figure: "portal",
    related: ["questionnaires", "events", "visualize"],
  }),
  app("expenses", {
    summary: "Record what's spent on each wedding and by the company, with proof, staff advances and handovers for review.",
    steps: [
      "Press Add expense on the Dashboard, or Add expense on the Expenses page. Choose what it's For: Company, or the event. It starts on the one you used last.",
      "Attach the GPay screenshot or a receipt photo (Take photo, Choose screenshot, or paste), then the amount, date, who was paid, the category, who paid and the UPI transaction ID. Time and the payee's UPI ID are under More details.",
      "The Expenses page shows this month's spending, recent expenses and every ledger (Company first). Open one to see its full list, filters and advances.",
      "Give money records a staff advance: who it's for, the amount and a settle-by date. Their expenses then come out of it, and the card shows what's left.",
      "When the event is done, Prepare handover checks for missing proof and duplicates, then creates a .zip file.",
      "Send the file to the colleague who'll check it. They open Expenses → Receive a handover, mark each expense Checked, Query or Reject, and Sign off.",
      "Import their reply back on your device. Once reconciled, Clear from this device removes the event's expenses.",
    ],
    tips: [
      "A UPI transaction ID already recorded for the event blocks the save, so nothing is entered twice.",
      "Nothing is deleted outright: removing an expense needs a reason and it can be restored; every edit is in its History.",
      "Expenses and screenshots stay in this browser only, so use your own phone.",
    ],
    faqs: [
      { q: "Can it read my Google Pay payments automatically?", a: "Not yet. Entry is manual for now; reading the details from screenshots is planned. A website can't read payment notifications." },
      { q: "Why can't I review a handover?", a: "The reviewer must be someone else: anyone who recorded or edited the expenses, or gave, held or moved money on its advances, is refused." },
      { q: "How is a staff advance settled?", a: "The card shows what's left. To settle, the money given, less the expenses accepted (with proof or a reviewer's check) and anything returned, is what's owed back; a negative figure is owed to the staff member. Queried or unchecked expenses hold the settlement until they're cleared, or it can be written off with a reason." },
      { q: "What do the warnings on an expense mean?", a: "They're checks, not errors: the same screenshot or the same amount, date and payee recorded before, no proof attached, a large amount, or a date outside the event. Only a UPI transaction ID already used in the event stops the save." },
    ],
    figure: "expenses",
    related: ["vendors", "data"],
  }),
  app("venues", {
    summary: "Search halls, hotels and resorts around Thiruvananthapuram, and start a proposal at one.",
    steps: [
      "Search by name, or filter by type (hotels, resorts, event venues) and area.",
      "Open a venue for its spaces, capacity, star rating, address and links.",
      "Start proposal begins a quotation with the venue already filled in.",
    ],
    tips: ["The Venue field in a proposal also suggests directory venues, and warns when the guests are more than its largest space holds."],
    related: ["studio", "plans"],
  }),
  app("visualize", {
    summary: "Share a PDF or Excel proposal as a private, password-protected, view-only page.",
    steps: [
      "Drop in a PDF or .xlsx file (up to 4 MB; PDFs up to 30 pages).",
      "Enter the client's name and a title.",
      "Choose a password (or Generate) and how long the link lasts: 7, 30 or 90 days.",
      "Create private link gives you the link and the password. Send them separately.",
      "Watch the list for views and the client's answer (approved or changes requested). Revoke ends access immediately.",
    ],
    tips: ["From Proposal Studio, the Review step's Send it to the client does all of this in one go."],
    faqs: [
      { q: "Can the client download or screenshot the file?", a: "They never receive the file itself: PDF pages arrive as watermarked images with their name, and Excel as values only. The page also hides itself when they switch away or press a screenshot key, though no website can block every screenshot." },
    ],
    figure: "share",
    related: ["studio", "portal"],
  }),
  app("experience", {
    summary: "Send a client the Experience Collection — 55 live counters, ateliers and keepsake stations, laid out like the brochure — and see which ones they tick and what they say.",
    steps: [
      "Open Experience Collection in the sidebar. Preview the collection shows it exactly as the client will see it: chapters of experience cards, with a chapter bar to jump between them.",
      "Under Send & responses, enter the client's name (and their mobile, for WhatsApp) and choose how long the link lasts.",
      "Create private link gives you the link. It needs no password, so anyone with the link can open it: send it only to the client.",
      "The client opens the link straight away, scrolls through the chapters (the chapter bar jumps between them), taps Add to my selection on the experiences they'd like and adds a note to any of them. Their choices save as they go, and My selection lists them.",
      "Back here, See choices lists what they picked with their comments; Copy as text puts it on the clipboard for a proposal or a message, and Show in the book shows the collection with their choices marked.",
    ],
    tips: [
      "The client can come back and change their choices any time while the link is active; you always see the latest.",
      "Revoke ends access at once and deletes their choices with the link, so copy them first.",
      "The link also appears in Visualize Proposal's list, marked EXP.",
    ],
    faqs: [
      { q: "Can the client copy or save the photos?", a: "Right-click, dragging, copying, printing and the screenshot keys are blocked, and the page hides itself when they switch away. No website can stop every screenshot or a phone camera, though." },
      { q: "How do I change the wording or photos?", a: "They live in public/config/experiences.json and public/images/experience/. Edits there show on the next reload, no rebuild needed." },
    ],
    related: ["visualize", "studio", "games"],
  }),
  app("food-seating", {
    summary: "Design one long table, send it to a client to type who sits beside whom, and let guests find their seat with a QR code.",
    steps: [
      "Open Food Seating in the sidebar. Under Design the table, give it a name, choose the seats (up to 60, with a chair at each end if you like) and pick a look; then change the cloth, runner, flowers and chairs as you wish. The table follows every change.",
      "Switch 2D | 3D above the table to see it set in a room. Drag to look round; Save image gives you a picture for the client.",
      "Enter the client's name (and their mobile, for WhatsApp), choose how long the link lasts, and press Create private link. It needs no password, so anyone with the link can open it: send it only to the client.",
      "The client types a guest's name beside each chair; Enter goes to the next one. In 3D they tap a chair instead. The names save as they go. On a phone the table stands upright, with the names on the left and right.",
      "Back here, See seating shows the client's table with the names in place. Edit design changes the table on the same link, and Copy as text copies the names as a numbered list.",
      "For the day itself, Download QR poster under See seating. Guests scan it at the entrance, type their name, and their chair lights up.",
    ],
    tips: [
      "The client can come back and change the names any time while the link is active. Press Refresh to see the latest.",
      "The guests' link ends with the client's, so choose a link that lasts past the event.",
      "The link also appears in Visualize Proposal's list, marked SEAT. Revoke ends it and deletes the names, so copy them first.",
    ],
    faqs: [
      { q: "Can I make the table smaller after names are typed?", a: "Yes. If someone would have no chair, it tells you who before it saves." },
      { q: "What can guests see with the QR code?", a: "Only seats that match the name they typed, and who sits on either side. They can't see the whole list or change anything." },
      { q: "Can I add a second table?", a: "It's one table per link. For several tables and other shapes, use Floor Plans, or a wedding's Seating tab." },
      { q: "Do the names go into the wedding's guest list?", a: "No. Food Seating stands on its own, so copy the names as text if you need them elsewhere." },
    ],
    related: ["layout", "plans", "games"],
  }),
  app("games", {
    summary: "Send a client the Bridal Shower Games — 31 games and activities in five chapters, laid out like the brochure — and see which ones they pick and what they say.",
    steps: [
      "Open Shower Games in the sidebar. Preview the games shows them exactly as the client will see them: the six-picks guide, a chapter bar with an energy filter, and a card for every game with How to play folded away.",
      "Under Send & responses, enter the client's name (and their mobile, for WhatsApp) and choose how long the link lasts.",
      "Create private link gives you the link. It needs no password, so anyone with the link can open it: send it only to the client.",
      "The client opens the link straight away, taps Add to our shower on the games they'd love (about six, one or two from each chapter; the strip at the top fills as they go) and adds a note to any of them. Their choices save as they go, and My selection lists them.",
      "Back here, See choices lists what they picked with their notes; Copy as text puts it on the clipboard, and Show in the book shows the games with their choices marked.",
    ],
    tips: [
      "The team's five favourite games carry a ★ ribbon on their cards.",
      "The energy filter (calm, lively, loud) helps a client balance the shower.",
      "The link also appears in Visualize Proposal's list, marked GAME. Revoke ends it and deletes the choices, so copy them first.",
    ],
    faqs: [
      { q: "How do I change a game or add one?", a: "The games live in public/config/games.json. Edits there show on the next reload, no rebuild needed." },
      { q: "Does the client see the sample cards and the run of show?", a: "Yes: after the games come four sample printed cards, a two-hour run of show and how the team runs the games, as in the brochure." },
    ],
    related: ["experience", "visualize"],
  }),
  app("guests", {
    summary: "Keep each wedding's guest list, let guests answer from their phone, then draw the floor plan and seat them.",
    steps: [
      "Open Guests & Seating in the sidebar. Every wedding is listed with its guests, replies and seating; Guests, Layout and Seating open that wedding's tab. (They're also tabs in each wedding's workspace under Events.)",
      "Add guests one household at a time (name, phone, side, group, how many people), or Paste a list straight from Excel or Google Sheets.",
      "Untick the functions a household isn't invited to. Everyone starts invited to all of them.",
      "In RSVP invitation, design it step by step (design, words, each function's time and place, replies) with a live phone preview beside it, then Create RSVP link. See RSVP Maker for the details.",
      "Each guest's WhatsApp button opens a message with their personal link. They see only their own invitation and answer Coming, Not sure or Not coming for each function, with how many and their meal.",
      "Replies come back when you open the Guests tab. The cards at the top count who's coming to each function.",
    ],
    tips: [
      "Changed the list or the date? Press Update RSVP link so guests see the latest; the links stay the same.",
      "Tick 'Let people who aren't on the list reply' for an open link you can post in a family group; those replies arrive as new guests.",
      "Use confirmed headcount sets the proposal's guest count from the replies, so per-guest items follow it.",
      "Guests never appear on the proposal or portal you share with the family.",
    ],
    faqs: [
      { q: "What happens after the reply-by date?", a: "The RSVP page stops taking replies at the end of that day (India time) and says so. Change the date and press Update RSVP link to open it again." },
      { q: "A guest says their link shows nothing.", a: "Links end when you turn RSVP off, and a mistyped link looks the same as a closed one. Send their personal link again from the guest's WhatsApp button." },
    ],
    figure: "guests",
    related: ["layout", "events"],
  }),
  app("invites", {
    summary: "Design each wedding's invitation, see it as guests will on their phone, and send everyone their own RSVP link.",
    steps: [
      "Open RSVP Maker in the sidebar to see every wedding's invitation: its design, whether the link is live or needs updating, who's coming and who hasn't replied. Open designer takes you to the wedding's Guests tab.",
      "Design: pick Kasavu, Floral, Temple or Minimal and the colours. The preview beside the steps shows exactly what guests see: switch it between Phone, Large screen and WhatsApp, pick which guest to see it as, or open it Full screen.",
      "Words: the couple's names (shown in script), an opening line, a message, the dress code and their story.",
      "Functions: for each function, the time, venue, address and a Google Maps link (in Google Maps, Share → Copy link). Guests get Get directions and Add to calendar.",
      "Replies: the reply-by date, meal choices, and whether people not on the list may reply through an open link.",
      "Share: Create RSVP link, then Send to the next guest opens WhatsApp with their personal link, one guest after another. Edit the message with {name}, {couple}, {link} and {date}.",
      "Or design your own card: in the Design step, Open the card editor. Start from a template, then add text, ornaments, shapes and photos, and drag, resize, rotate and restyle everything. Guests see your card above the reply form; ⤓ PNG and ⤓ PDF save it as an image or a print-ready 5 × 7 page.",
    ],
    tips: [
      "Changed something after sending? The status says Needs update: press Update RSVP link and everyone's link shows the latest, without sending again.",
      "Each guest's WhatsApp button in the list shows Sent ✓ once they've been sent theirs.",
      "In the card editor, the Couple, Dates, Venue and Guest's name chips fill themselves in; each guest's link shows their own name.",
      "Select a box, circle, arch, diamond, heart or hexagon, then upload a photo: the photo fills it in that shape.",
      "The card editor has 16 templates in three groups (Wedding; Haldi, Mehndi & Sangeet; Photo & save the date) and ornaments such as a lotus, marigold toran, temple bells, rings, paisley, kolam, corners, sparkles, a flourish and a peacock feather.",
      "Preview As a guest shows their name on the card and in the greeting; Someone on the open link shows it without a name.",
      "Double-click a photo on the card to move and zoom it inside its frame.",
      "Pick a colour palette under Background (or Templates) to recolour the whole card at once; Undo brings the old colours back.",
      "Select several items and press Group (Ctrl+G) so they move as one; Alt-click picks one item inside a group.",
      "Card photos stay on this device until you create or update the RSVP link; then they're stored encrypted with the invitation.",
      "Save as template keeps a card design to reuse for the next wedding.",
    ],
    faqs: [
      { q: "Can guests see each other's replies?", a: "No. A personal link shows only that household's invitation and reply. The open link asks for a name and phone and shows nothing about anyone else." },
    ],
    figure: "invite",
    related: ["guests", "events"],
  }),
  app("plans", {
    summary: "Floor plans and seating that aren't tied to a wedding: a venue's standard layout, a mock-up for a pitch, or practice.",
    steps: [
      "Open Floor Plans in the sidebar and press New plan: a name, the venue and roughly how many guests.",
      "Layout: answer three quick questions (the room, the style, the guests) and the tables are laid out for you, or pick a template, a saved venue plan or an empty room; then add the mandap, an aisle and the rest (see Venue layout & seating).",
      "Guests: add households or paste a list from a spreadsheet (name, phone, side, group, people). There's no RSVP: everyone on the list is seated.",
      "Seating: drag households onto tables or use Auto-seat, as for a wedding.",
      "The Counts panel totals tables and chairs; Inventory ▾ downloads the list for the rental vendor as PDF or Excel.",
      "Copy into a wedding puts the layout on one of a wedding's functions (the wedding seats its own guests). Duplicate makes a copy to try another idea.",
      "Background ▾ puts the venue's own drawing (a photo, scan or PDF page) under the plan: Set the scale by measuring one wall you know, then trace over it.",
      "Print ▾ saves the plan to scale (1:50 to 1:500 on A4 or A3) with a scale bar, legend, sizes and counts, for the venue and décor teams.",
    ],
    tips: [
      "New to the editor? Start the tutorial opens a practice plan and walks you through it step by step.",
      "Start from a template (round, banquet, family-style, U-shaped, horseshoe, serpentine, square, cocktail, lounge, mixed, sadya hall, engagement and more), then ✨ Auto-layout to lay the tables out for any number of guests.",
      "⛶ Fullscreen (or F) gives the editor the whole screen; Esc or the button brings it back.",
      "✓ Checks looks for narrow aisles, tables too close together, chairs too near the stage or an entrance, and a crowded room, and fixes what it can in one click.",
      "Plans are saved on this device; Export and Import move them to another.",
    ],
    figure: "seating",
    related: ["layout", "shortcuts"],
  }),
  {
    id: "layout",
    title: "Venue layout & seating",
    icon: "pin",
    group: "apps",
    href: "#/events",
    figure: "layout",
    related: ["plans", "guests", "shortcuts"],
    summary: "Draw each function's floor plan, then seat the guests at its tables and print the seating plan.",
    steps: [
      "Open a wedding from Events, then the Layout tab, and pick the function.",
      "Answer three quick questions, with a live drawing beside them: the room (a venue from the directory, the size you know, or sized for your guests), the style (round tables, long tables, sadya rows or chair rows, with a stage or mandap and an entrance) and the guests. Create the plan lays the tables out; if the room is too small, Make the room bigger offers one that fits. Or browse all templates, a plan saved for this venue, or an empty room.",
      "Add tables, chair rows, stage, mandap, dance floor, buffet and more: click an item under Add, or drag it straight onto the plan where you want it.",
      "Drag a table to move it: it snaps to the grid and lines up with its neighbours (gold guide lines); hold Alt to place it freely. Pull any of the eight handles to resize it and the top knob to rotate it; the size, angle and seats show as you drag, and the chairs follow the table's size. The edit tools (Q all handles, W move only, E rotate only, R resize only, Z zoom) keep the handles you don't want out of the way, as in 3D.",
      "The small toolbar above a selected table changes its seats (− and +), rotates it 90°, duplicates, locks it in place or deletes it. Right-click (or press and hold on a phone) for more: copy, paste here, bring to front, send to back.",
      "Click a table or any of its chairs to select it. Drag across empty floor to select several (left to right picks what's wholly inside, right to left anything it touches; Shift adds), then move, align or space them evenly. Alt-click picks the item underneath; ☰ Layers lists everything, to select, hide, lock or reorder.",
      "Pan with the ✋ Hand tool (H), by holding Space, with the middle mouse button or with two fingers; ⬚ Select (V) goes back to box selection. Scroll or pinch to zoom.",
      "Use the keyboard for speed: the shortcuts are listed below.",
      "Open the Seating tab. Drag a household from the list onto a table or a seat, or tap them and then tap a table. Auto-seat fills the rest, keeping households and groups together.",
      "Download seating PDF prints the floor plan, each table's guests and an A–Z list for the welcome desk.",
    ],
    tips: [
      "m · ft · cm in the toolbar shows every length in metres, feet and inches (the way venues quote halls) or centimetres: the sizes, rulers, measurements, counts and printouts. Type a length in any unit, such as 60' or 12' 6\" or 240 cm, and it's converted. Plans are always saved in metres, so switching never changes them.",
      "Templates… covers the common seating styles: round tables, banquet long tables, family-style rows, U-shaped, horseshoe, serpentine, square tables, cocktail-style (mostly standing at high tables), lounge (sofas, armchairs, coffee tables) and mixed, plus the ceremony, sadya, reception and engagement plans. Each is sized for your guests.",
      "The Curved table (under Seating) builds horseshoes and serpentines: set its curve (30–180°) and whether chairs go on both edges or the outside only. A long table can also seat one side only (for a U or a head table) or all round (square tables).",
      "Standing cocktail tables, coffee tables and armchairs (a sofa size) dress cocktail and lounge areas; they aren't seats in the seating chart.",
      "✨ Auto-layout lays the tables out for you: pick round tables, long tables, sadya lines or chair rows, the guests and a table size. It keeps the stage, mandap, dance floor, bars and entrances where they are, leaves room to walk and serve, and says how many guests don't fit. Templates… in the Plan panel swaps the whole plan for another template.",
      "In the Seating tab, Colour by switches the chairs between the guests' side, group or meal choice, with a key and counts. Each table shows its meals, and the seating PDF adds a Meals by table page for the caterer.",
      "More to place under Décor & lighting and Venue & services: floral arch, flower wall, nilavilakku, light stands, umbrellas, speakers and a generator.",
      "The bar above the plan always shows seats against guests (the larger of those who said yes and the expected number): ✓ spare, only a few spare, or how many are short, with Add tables… to lay out more.",
      "Simple shows the everyday tools (undo, zoom, ✨ Auto-layout, Tables ▾, Checks, Image) and the most used items; Advanced (top right of the toolbar) adds rulers, the Realistic/Plain look, Hand and Measure, Grid of tables, Renumber, Background, Print, Inventory and Layers. The tutorial always shows every tool.",
      "In the Seating tab, Find a guest also finds people who already have a seat: press their table to light it up and bring it into view. Click a table to give it a name, such as Bride's family 1.",
      "Overlapping items are outlined in red. The Room panel compares seats with the guests coming and the venue's capacity, and ✓ Checks flags narrow aisles, tight gaps between tables and blocked entrances.",
      "A dance floor, aisle or stage always sits under the tables, so tables on top of it stay easy to click.",
      "Lock the stage, mandap and walls once they're placed, so they don't move while you arrange tables round them.",
      "Realistic shows chairs, tablecloths with table numbers, a chequered dance floor and the mandap's pillars; Simple shows plain shapes. Rulers adds metre rulers; Measure (or M) lets you drag to measure a distance. The minimap in the corner jumps to any part of the room.",
      "Grid of tables adds rows × columns of tables in one go; Renumber numbers them left to right, top to bottom; Image downloads the plan as a picture to send to the family or the venue.",
      "Select an item to type its exact size in metres, or pick a common size (mandap 4 × 4 to 8 × 8 m, stage, aisle, table sizes). Tables ▾ sets every table to the same number of seats or spreads a number of guests across them.",
      "The Counts panel totals tables, chairs and every item as you work; Inventory ▾ downloads the list for the rental vendor as PDF or Excel. New to it? Press 🎓 Tutorial for a step-by-step walk-through.",
      "Press 3D (top right) to look round the dressed room: tables laid with chargers, plates and glasses, centrepieces with candles, Chiavari chairs, the draped stage, the mandap with its marigolds, string lights. Overview, Top, From the entrance and From the stage glide the camera there; Walk lets you walk round (W A S D or the arrow keys); ◎ Showcase slowly circles the room for showing the family.",
      "In 3D, Evening gives warm light with glowing candles and string lights, Day bright daylight. High quality adds a soft glow round the lights (Standard is faster on phones). Labels hides the table numbers. Save image downloads a picture at twice the size with the plan's name along the bottom. In the Seating tab, the 3D cushions show the Colour by colours; seat guests in 2D.",
      "You can edit in 3D too: click an item to select it, then W moves it (drag the arrows), E rotates it (drag the ring), R resizes it (drag the handles) and Z zooms; Q goes back to Select. The panel on the right changes its name, size, turn, seats and lock; Ctrl+D duplicates, Delete removes, Ctrl+Z undoes. In Walk mode W A S D still walk.",
      "In 3D, 🎨 Style dresses the room: a whole look (Kerala traditional, Royal, Garden party, Glamour night, Pastel dream) or Surprise me, then the mood, time of day, uplight colour, string lights, linen, chairs, flowers, drapes, carpet and floor. It's saved with the plan.",
      "3D extras: 🪩 Dance lights over the dance floor, ✨ Sparklers for the entrance, and 📷 Photo mode for a clean picture to save.",
      "Save as a venue plan to reuse the room for the next wedding there.",
      "Seating flags anyone seated who has since said no, households split over tables, and people who lost a seat when a table changed.",
    ],
    shortcuts: [
      { keys: "Arrow keys", does: "Move the selection 25 cm (with Shift, 1 m)" },
      { keys: "Q / W / E / R", does: "All handles / move only (no handles) / rotate knob only / resize handles only, in 2D as in 3D" },
      { keys: "Z", does: "Zoom tool: click to zoom in, Alt-click to zoom out, drag up or down" },
      { keys: "Shift+E / Shift+Q", does: "Turn the selection 15° clockwise / anticlockwise" },
      { keys: "+ / −", does: "One seat more / fewer at the selected table" },
      { keys: "Delete", does: "Remove the selection" },
      { keys: "Ctrl+C / Ctrl+V / Ctrl+D", does: "Copy, paste, duplicate" },
      { keys: "Ctrl+A", does: "Select everything" },
      { keys: "Ctrl+] / Ctrl+[", does: "Bring forward / send backward (with Shift: to front / to back)" },
      { keys: "Ctrl+Z / Ctrl+Y", does: "Undo / redo" },
      { keys: "V / H", does: "Select tool (drag a box; Q too) / Hand tool (drag to pan)" },
      { keys: "Space + drag", does: "Pan while held" },
      { keys: "Alt + click", does: "Pick the item underneath" },
      { keys: "Alt + drag", does: "Place freely, without snapping" },
      { keys: "M", does: "Measure a distance (Shift keeps the line straight)" },
      { keys: "L", does: "Show or hide the Layers panel" },
      { keys: "F", does: "Fullscreen on and off" },
      { keys: "Esc", does: "Clear the selection, close a menu, leave fullscreen" },
      { keys: "W A S D / arrows", does: "Walk, in the 3D view's Walk mode" },
      { keys: "3D: Q / W / E / R", does: "Select, Move, Rotate (15° steps; Shift for any angle), Resize the selected item in the 3D view" },
      { keys: "3D: Z", does: "Zoom: drag up or down, click to zoom in there, Alt-click to zoom out" },
      { keys: "3D: Ctrl+D / Delete", does: "Duplicate / delete the selection in the 3D view" },
      { keys: "3D: arrows / Ctrl+Z", does: "Nudge the selection (Shift: 1 m) / undo in the 3D view (Ctrl+Y redoes)" },
      { keys: "3D: Esc", does: "Deselect, then go back to the Select tool" },
    ],
  },
  {
    id: "settings",
    title: "Company settings",
    icon: "settings",
    group: "more",
    related: ["studio", "data"],
    href: "#/settings",
    summary: "Your company details, brand look, logo, money defaults, terms and catalogue, edited in the app.",
    steps: [
      "Open Settings at the bottom of the sidebar.",
      "Company: name, tagline, legal name, GSTIN, phone, email, address and the point of contact printed on proposals.",
      "Brand look: start from a preset, then set your brand colour, background, text and dark-surface colours, the heading, body and script fonts, corners and spacing. The preview shows the result, and the checks say whether text stays readable.",
      "Logo & money: upload your logo (PNG, JPG, WebP or SVG under 400 KB), and set the co-ordination %, GST % and when the balance falls due.",
      "Terms: the standard terms printed on every proposal, one per line. Reorder them with the arrows.",
      "Catalogue: rename and reorder categories, and add, edit or remove elements with their unit, rate (or as per actuals), per-guest quantity, description and which occasions they suit.",
      "Press Save changes. New proposals and exports use them straight away.",
    ],
    tips: [
      "Settings are saved on this device. Use Backup → Export settings, then Import settings on a colleague's device; the brand look travels with them.",
      "Your brand look is for the team's app only. Clients see shared proposals, the portal and RSVP pages in the page theme you choose when sharing.",
      "If a colour would be hard to read, the brand look strengthens the text colour automatically and tells you.",
      "Reset to original goes back to the details and catalogue the site was published with.",
      "Proposals already made keep their own copy of each element, so editing the catalogue doesn't change them.",
    ],
  },
  {
    id: "quest",
    title: "Wedding Quest",
    icon: "help",
    group: "start",
    related: ["start"],
    summary: "A light-hearted guide: a spotlight tour and missions that tick themselves off as you work.",
    steps: [
      "Press the gold button in the bottom-right corner of any page to open the quest log.",
      "Take the tour for a two-minute walk through the Dashboard, Proposal Studio, the CRM and Events. Use Next and Back, the arrow keys, or Skip tour.",
      "Missions such as Start your first proposal tick themselves off when you do them. Show me takes you to the right page.",
      "Each mission earns XP, taking you from Fresh Garland to Muhurtham Legend.",
    ],
    shortcuts: [
      { keys: "→ / ←", does: "Next / previous step of the tour" },
      { keys: "Esc", does: "End the tour or close the quest log" },
    ],
  },
  {
    id: "shortcuts",
    title: "Keyboard shortcuts",
    icon: "list",
    group: "more",
    related: ["layout", "quest"],
    summary: "Every key that does something, in one place.",
    steps: [
      "Most of Event Bridge works with a mouse or a finger; these keys save time where you work a lot, mostly in the floor plan editor.",
      "Click the floor plan first, so the keys go to it rather than the page.",
    ],
    shortcuts: [
      { keys: "Ctrl+K / ⌘K", does: "Search everything: weddings, clients, vendors, tasks, plans, apps and help" },
      { keys: "Esc", does: "Close a dialog, menu, help panel or the tour" },
      { keys: "Enter", does: "Save a field you're editing in the floor plan's panels" },
      { keys: "Floor plan: arrows, R, + / −", does: "Move, rotate, change seats (see Venue layout & seating for all of them)" },
      { keys: "Floor plan: V / H / M / L / F", does: "Select, Hand, Measure, Layers, Fullscreen" },
      { keys: "Floor plan: Ctrl+Z / Ctrl+Y", does: "Undo / redo" },
      { keys: "3D Walk: W A S D", does: "Walk round the room" },
      { keys: "3D: Q / W / E / R / Z", does: "Select, Move, Rotate, Resize, Zoom (Ctrl+D duplicates)" },
      { keys: "Tour: → / ←", does: "Next / previous step" },
    ],
  },
  {
    id: "data",
    title: "Your data & backups",
    icon: "book",
    group: "start",
    related: ["start", "settings"],
    summary: "What's kept on this device, what goes to the server, and how to move your work.",
    steps: [
      "Proposals, enquiries, tasks, vendors, questionnaires, floor plans, settings and the cost sheet are saved in this browser as you work. Nothing needs saving by hand.",
      "Expenses, receipt screenshots and venue drawings for floor plans are kept in this browser's larger storage, because pictures are too big for the rest.",
      "Only what you share goes to the server: private links (Visualize, Share with client), client portals and RSVP links. They're stored encrypted.",
      "To move work to another device, use each app's Export and Import: Back up all in Proposal Studio, Export in the CRM, Tasks, Vendors, Questionnaires and Floor Plans, Export settings in Settings, and Prepare handover for expenses.",
    ],
    tips: [
      "Back up regularly: clearing the browser's site data, or a new phone, starts from empty. The Studio home reminds you after 7 days.",
      "Another person's browser has its own copy: two people editing the same proposal on two devices don't see each other's changes until one imports the other's backup.",
    ],
  },
  {
    id: "faq",
    title: "Questions",
    icon: "help",
    group: "more",
    related: ["data"],
    summary: "Common questions about data, sharing and privacy.",
    steps: ["Search above, or open a question below."],
    faqs: [
      { q: "How do I move my work to another device?", a: "On the Proposal Studio home, Back up all downloads every proposal as a file; Import it on the other device. The CRM, Tasks, Vendors and Questionnaires each have their own Export and Import." },
      { q: "Can a client ever see our costs or margin?", a: "No. Costs stay on this device and are removed from every PDF, Excel file, web page and portal the client receives." },
      { q: "How should I send a private link?", a: "Send the link and the password separately, for example the link by email and the password by WhatsApp. WhatsApp buttons open the message ready to send; nothing goes until you press Send." },
      { q: "A client says their link doesn't work.", a: "Links can end (7, 30 or 90 days) or be revoked, and a wrong password looks the same as an ended link. Create a new link, or Update portal for a client portal." },
      { q: "I was signed out while sharing.", a: "Sessions last 12 hours. Choose Sign in again; the open proposal reopens afterwards." },
    ],
  },
];

const textOf = (parts: (string | undefined)[]) => parts.filter(Boolean).join(" ").toLowerCase();
const hasAll = (text: string, terms: string[]) => terms.every((t) => text.includes(t));

/**
 * The topics matching every word of the query, case-insensitively. A topic found only through its questions keeps just
 * the questions that match; an empty query returns everything.
 */
export function searchHelp(topics: HelpTopic[], query: string): HelpTopic[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return topics;
  const out: HelpTopic[] = [];
  for (const t of topics) {
    const main = textOf([t.title, t.summary, ...t.steps, ...(t.tips ?? [])]);
    const faqs = t.faqs ?? [];
    const faqHits = faqs.filter((f) => hasAll(textOf([f.q, f.a]), terms));
    if (hasAll(main, terms)) out.push(t);
    else if (faqHits.length) out.push({ ...t, faqs: faqHits });
    else if (hasAll(textOf([main, ...faqs.map((f) => `${f.q} ${f.a}`)]), terms)) out.push(t);
  }
  return out;
}

export type HitKind = "topic" | "step" | "tip" | "faq" | "shortcut";
export interface HelpHit {
  topic: HelpTopic;
  kind: HitKind;
  /** the step, tip, question or shortcut's position in its list (0 for the topic itself) */
  index: number;
  text: string;
  score: number;
}

const WEIGHT: Record<HitKind, number> = { topic: 4, step: 3, faq: 3, tip: 2, shortcut: 2 };

/**
 * Search results that point at the exact step, tip, question or shortcut, for jumping straight there. An item
 * matches when it holds every word, or when it and its topic's title do together (ranked lower). Topics whose
 * title or summary match come first, then steps and questions, then tips and shortcuts.
 */
export function searchHits(topics: HelpTopic[], query: string, limit = 40): HelpHit[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const hits: HelpHit[] = [];
  for (const t of topics) {
    const title = t.title.toLowerCase();
    const add = (kind: HitKind, index: number, text: string) => {
      const own = text.toLowerCase();
      if (hasAll(own, terms)) hits.push({ topic: t, kind, index, text, score: WEIGHT[kind] * 2 });
      else if (hasAll(`${title} ${own}`, terms)) hits.push({ topic: t, kind, index, text, score: WEIGHT[kind] });
    };
    if (hasAll(textOf([t.title, t.summary]), terms)) hits.push({ topic: t, kind: "topic", index: 0, text: t.summary, score: WEIGHT.topic * 3 });
    t.steps.forEach((s, i) => add("step", i, s));
    (t.faqs ?? []).forEach((f, i) => add("faq", i, `${f.q} ${f.a}`));
    (t.tips ?? []).forEach((s, i) => add("tip", i, s));
    (t.shortcuts ?? []).forEach((s, i) => add("shortcut", i, `${s.keys}: ${s.does}`));
  }
  // stable: equal scores keep the topics' order
  return hits.map((h, i) => ({ h, i })).sort((a, b) => b.h.score - a.h.score || a.i - b.i).slice(0, limit).map((x) => x.h);
}

/** every topic in reading order: Getting started, then the apps, then the rest */
export const ORDERED: HelpTopic[] = GROUPS.flatMap((g) => HELP.filter((t) => t.group === g.id));

/** the topic, then the next and previous ones in reading order */
export function neighbours(topics: HelpTopic[], id: string) {
  const i = topics.findIndex((t) => t.id === id);
  return { topic: topics[i], prev: i > 0 ? topics[i - 1] : undefined, next: i >= 0 && i < topics.length - 1 ? topics[i + 1] : undefined };
}
