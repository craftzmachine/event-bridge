export interface Choice {
  id: string;
  label: string;
  blurb?: string;
  image?: string;
}

export interface Category {
  id: string;
  label: string;
  order: number;
}

export interface CatalogUpgrade {
  id: string;
  name: string;
  price: number;
}

export interface CatalogElement {
  id: string;
  name: string;
  category: string;
  description?: string;
  unit: string;
  defaultQty: number;
  /** null = billed "as per actuals" */
  defaultPrice: number | null;
  eventTypes: string[];
  ceremonyStyles: string[];
  upgrades?: CatalogUpgrade[];
  image?: string;
  /** priced per guest: the quantity is the guest count × this (e.g. 1 chair per guest, 0.1 tables) */
  perGuest?: number;
}

export interface Catalog {
  eventTypes: Choice[];
  ceremonyStyles: Choice[];
  categories: Category[];
  elements: CatalogElement[];
}

export interface Brand {
  company: string;
  tagline: string;
  legalName: string;
  logo: string;
  address: string;
  phone: string;
  email: string;
  gstin: string;
  contact: { name: string; role: string; phone: string; email: string };
  currency: string;
  coordinationPct: number;
  coordinationLabel: string;
  gstPct: number;
  colors: { ink: string; accent: string; soft: string; line: string };
  terms: string[];
  /** the standard payment milestones; when missing, 70% at booking and the balance before the event */
  paymentPlan?: { label: string; pct: number; when: "booking" | "before-event" }[];
  /** days before the first event date that a "before-event" milestone falls due (default 7) */
  balanceDueDays?: number;
  /** expense categories for the whole team, added to the defaults (Purchases, Ceremonial, Travel…) */
  expenseCategories?: { id: string; label: string }[];
  /** company expense categories, added to the defaults (Office & rent, Utilities, Fuel & travel…) */
  companyExpenseCategories?: { id: string; label: string }[];
  /** sign-in emails allowed to give, settle and close staff advances; when missing, anyone signed in can */
  advanceManagers?: string[];
  /** where families leave a review (Google, Facebook…); Event Flow's thank-you message links it */
  reviewUrl?: string;
}

export interface VenueSpace {
  name: string;
  size?: string;
  capacity?: number;
  note?: string;
}

export interface Venue {
  id: string;
  name: string;
  aka?: string;
  type: string;
  area: string;
  city: string;
  address?: string;
  stars?: number;
  phone?: string;
  website?: string;
  /** The venue's own photo gallery, linked rather than copied (official photos are copyrighted). */
  gallery?: string;
  /** Shown first, as the large card above the directory grid. */
  featured?: boolean;
  description?: string;
  photo?: string;
  photoIsRepresentative?: boolean;
  /** Required with a real venue photo: who took it, its licence, and the page it came from. */
  photoCredit?: PhotoCredit;
  /** What the photo shows, for screen readers (e.g. "Infinity pool above the sea at …"); falls back to the name */
  photoAlt?: string;
  spaces: VenueSpace[];
  features?: string[];
  verification?: string;
  sources?: string[];
}

export interface PhotoCredit {
  author: string;
  license: string;
  licenseUrl?: string;
  /** e.g. the Wikimedia Commons file page */
  source: string;
}

export interface VenueDirectory {
  note?: string;
  venueTypes: { id: string; label: string }[];
  venues: Venue[];
}

/** off = not shown, offer = listed as an optional upgrade, include = added to the price */
export type UpgradeMode = "off" | "offer" | "include";

export interface LineUpgrade {
  id: string;
  name: string;
  price: number;
  mode: UpgradeMode;
}

export interface Line {
  uid: string;
  elementId: string | null;
  name: string;
  category: string;
  unit: string;
  qty: number;
  /** null = as per actuals, excluded from totals */
  rate: number | null;
  notes: string;
  /** true = additional option, not part of the Grand Total */
  optional: boolean;
  upgrades: LineUpgrade[];
  /** the function (Proposal.functions id) it belongs to; none = the first function, or no functions at all */
  fn?: string;
  /** while set, qty follows the guest count: ⌈guests × perGuest⌉ */
  perGuest?: number;
  /** internal cost per unit (like rate); never shown to clients or exported */
  cost?: number | null;
  /** set on an add-on agreed on the event day (Event Flow): the date (YYYY-MM-DD) */
  addedOn?: string;
  /** who on the family's side OK'd that add-on */
  approvedBy?: string;
}

/**
 * A ready-made starting point: an occasion and its elements, without any client. Team packages live in
 * public/config/packages.json; a planner's own are kept on their device.
 */
export interface ProposalPackage {
  id: string;
  name: string;
  description?: string;
  eventType: string | null;
  style: string | null;
  lines: Line[];
  functions?: EventFunction[];
  terms?: string[];
  coordinationPct?: number;
  notes?: string;
}

export type QuestionType = "short" | "long" | "choice" | "multi" | "date" | "number" | "yesno";

export interface Question {
  id: string;
  text: string;
  type: QuestionType;
  /** for choice and multi */
  options?: string[];
  required?: boolean;
  help?: string;
}

export interface QuestionnaireTemplate {
  id: string;
  title: string;
  intro?: string;
  questions: Question[];
  updatedAt?: string;
  /** from public/config/questionnaires.json: shared with the team, read-only here */
  team?: boolean;
}

/** A questionnaire sent to a wedding's family: its questions as sent, and their answers (a list for multi). */
export interface SentQuestionnaire {
  id: string;
  templateId?: string;
  title: string;
  intro?: string;
  questions: Question[];
  answers: Record<string, string | string[]>;
  sentAt: string;
  answeredAt?: string;
  /** who filled the answers in last: the team (from a call) or the family (in the portal) */
  answeredBy?: "team" | "client";
}

/** One task on a wedding's checklist: due on a fixed date, or N days before the first event date (negative: after). */
export interface ChecklistItem {
  id: string;
  title: string;
  /** YYYY-MM-DD; wins over offsetDays */
  due?: string;
  offsetDays?: number;
  /** who has to do it: the team, or the family */
  owner: "team" | "client";
  state: "todo" | "doing" | "done";
  done?: { at: string; by: string };
  notes?: string;
}

/** A checklist task the team starts every wedding with (public/config/checklists.json, or the built-in list). */
export interface ChecklistTemplate {
  id: string;
  title: string;
  offsetDays: number;
  owner: "team" | "client";
  /** like catalogue elements: missing or ["*"] means every event type / ceremony style */
  eventTypes?: string[];
  ceremonyStyles?: string[];
}

/** One function of a multi-function celebration: Haldi, Mehendi, Muhurtham, Reception… */
export type CoordinationKind = "hindu" | "reception" | "sangeet" | "other";
export interface CoordPerson {
  name: string;
  phone: string;
}
export interface CoordCue {
  id: string;
  time: string;
  action: string;
  owner: string;
  backup: string;
  dependency: string;
  actual: string;
}
export interface CoordIssue {
  id: string;
  time: string;
  issue: string;
  action: string;
  closed: string;
}
/** Who else sees a day-of item besides the team and its tagged vendors. */
export type DayAudience = "couple" | "guests" | "vendors";
export type DayItemState = "todo" | "live" | "done";
/** One moment of the wedding day: "Baraat arrives", "Muhurtham", "Shuttle leaves the hotel". */
export interface DayItem {
  id: string;
  /** function id ("" when the proposal has no functions) */
  fn: string;
  /** current planned time, "HH:MM", or "" for not yet timed */
  time: string;
  /** the time before the first delay; set by a delay, so the original stays visible */
  planned?: string;
  /** duration in minutes; 0 = a moment */
  mins: number;
  title: string;
  place: string;
  /** internal: never shown to vendors, guests or the couple */
  notes: string;
  /** vendor names (matched to the rolodex by name) */
  vendors: string[];
  /** the team member accountable */
  owner: string;
  /** "vendors" means every vendor, not only the tagged ones */
  audience: DayAudience[];
  state: DayItemState;
  startedAt?: string;
  doneAt?: string;
}
export interface DayOf {
  items: DayItem[];
}

/** One Event Flow step's saved state. Steps that tick themselves from data (payments, answers) need none. */
export interface FlowStepState {
  done?: boolean;
  by?: string;
  at?: string;
  /** "I can't do this yet": hidden from Now until this date (YYYY-MM-DD), with the reason */
  snoozeUntil?: string;
  reason?: string;
  /** a written-off balance or a skipped optional step: done, with why */
  note?: string;
}
export type FlowIssueKind = "late-vendor" | "missing" | "unhappy" | "other";
export interface FlowIssue {
  id: string;
  kind: FlowIssueKind;
  note: string;
  fn: string;
  at: string;
  by: string;
  /** "sorted" with a note, or "manager" when it needs one */
  outcome?: "sorted" | "manager";
  outcomeNote?: string;
}
export interface FlowSignoff {
  happy: boolean;
  note: string;
  name: string;
  by: string;
  at: string;
}
export interface EventFlow {
  /** the salesperson's sign-in email; unset = nobody yet (shows under Mine for everyone) */
  owner?: string;
  /** a colleague covering on the day */
  cover?: string;
  steps: Record<string, FlowStepState>;
  /** the answer to "anything you promised that isn't written here?" */
  promises?: string;
  issues: FlowIssue[];
  /** function id ("" without functions) → the family's sign-off */
  signoffs: Record<string, FlowSignoff>;
}

/** The on-site coordination & responsibility sheet for one function. Every text field may be empty. */
export interface CoordinationSheet {
  /** the function it's for (EventFunction id), or "" for a proposal without functions */
  fnId: string;
  kind: CoordinationKind;
  details: {
    client: string;
    functionDate: string;
    spaces: string;
    guests: string;
    timings: string;
    lead: CoordPerson;
    family: CoordPerson;
    officiant: CoordPerson;
    venueManager: CoordPerson;
    emergency: CoordPerson;
  };
  team: { c1: CoordPerson; c2: CoordPerson; c3: CoordPerson; backupLead: string; channel: string; briefing: string };
  /** H1–H6, in order */
  hostesses: { name: string; reporting: string; breaks: string; relief: string }[];
  timeline: CoordCue[];
  /** one per READINESS item, in order */
  readiness: boolean[];
  issues: CoordIssue[];
  /** one per HANDOVER item, in order */
  handover: boolean[];
  review: { wentWell: string; gaps: string; corrective: string; signOff: string };
  updatedAt?: string;
}

export interface EventFunction {
  id: string;
  label: string;
  /** YYYY-MM-DD, one of client.dates, or "" for not yet fixed */
  date: string;
}

export type PaymentMethod = "upi" | "bank" | "cheque" | "cash" | "card";

export interface Milestone {
  id: string;
  label: string;
  /** share of the total including GST */
  pct: number;
  /** YYYY-MM-DD, or "" when it can't be dated yet */
  due: string;
}

export interface Payment {
  id: string;
  date: string;
  amount: number;
  method: PaymentMethod;
  reference?: string;
  note?: string;
  receiptNo: string;
}

export interface Proposal {
  id: string;
  createdAt: string;
  updatedAt: string;
  client: {
    name: string;
    contact: string;
    /** first (earliest) event date, YYYY-MM-DD; kept for drafts saved before multi-date support */
    date: string;
    /** every event date, sorted; older drafts don't have it, so read through eventDates() */
    dates?: string[];
    venue: string;
    location: string;
    /** expected guests; per-guest lines follow it */
    guests?: number | null;
    /** the family's budget for the whole proposal (compared with the Grand Total) */
    budget?: number | null;
  };
  ref: string;
  eventType: string | null;
  style: string | null;
  lines: Line[];
  /** the wedding's to-do list, timed back from the first event date; internal, never on client outputs */
  checklist?: ChecklistItem[];
  /** questionnaires sent to the family, with their answers */
  questionnaires?: SentQuestionnaire[];
  /** the family's client portal (a Visualize Proposal share of kind "portal") */
  portalShareId?: string;
  /** on-site coordination sheets, one per function; internal, never on client outputs */
  coordination?: CoordinationSheet[];
  /** the wedding day's run of show (the Day-of tab); internal until a role-filtered copy is published */
  dayOf?: DayOf;
  /** the salesperson's guided path from deal won to closed (Event Flow); internal, never on client outputs */
  flow?: EventFlow;
  coordinationPct: number;
  /** null = no round-off; otherwise the Grand Total quoted to the client */
  grandTotal: number | null;
  terms: string[];
  notes: string;
  /** where it stands with the client; older drafts have none, so read through proposalStatus() */
  status?: ProposalStatus;
  /** when the status last changed (ISO) */
  statusAt?: string;
  /** when it was first marked sent (ISO); kept when it later becomes accepted or lost */
  sentAt?: string;
  /** the latest Visualize Proposal share made from it with "Share with client" */
  shareId?: string;
  /** the theme chosen for sharing it as a web page (a ThemeId); unset means the planner's current theme */
  pageTheme?: string;
  /** functions of a multi-function celebration; none = one list, as before */
  functions?: EventFunction[];
  /** the payment plan and what has been received; unset = the standard plan, nothing received */
  payments?: { plan?: Milestone[]; received: Payment[] };
  /** the couple's guests and their RSVP link; internal, never on the shared proposal */
  guestList?: GuestList;
  /** floor plans, one per function id ("" without functions) */
  layouts?: Record<string, VenueLayout>;
  /** who sits where: function id → table item id → guest id per seat (null = empty seat) */
  seating?: Record<string, Record<string, (string | null)[]>>;
}

export type GuestSide = "bride" | "groom" | "both" | "";
export type RsvpStatus = "yes" | "no" | "maybe";

export interface Guest {
  id: string;
  name: string;
  phone?: string;
  side: GuestSide;
  /** Family, Friends, Work… free text, used to keep people together */
  group?: string;
  /** how many people the invitation is for (the household) */
  invited: number;
  /** function ids they're invited to ("" when the proposal has no functions) */
  fns: string[];
  /** personal RSVP code, part of their link */
  code: string;
  /** their answer per function */
  reply?: Record<string, { status: RsvpStatus; count: number }>;
  meal?: string;
  dietary?: string;
  note?: string;
  /** when they last answered (ISO) */
  repliedAt?: string;
  /** when the team last sent them their invitation on WhatsApp (ISO) */
  sentAt?: string;
  /** "rsvp" when they added themselves through an open RSVP link */
  source?: "team" | "rsvp";
}

export interface RsvpSettings {
  /** the server's RSVP link id and token, once created */
  shareId?: string;
  token?: string;
  /** last day to reply, YYYY-MM-DD */
  deadline?: string;
  meals: string[];
  /** people not on the list may reply with their name and phone */
  open: boolean;
  message?: string;
  /** a fingerprint of what was last sent to the server, to tell when the link needs updating */
  synced?: string;
  /** the invitation's look (drawn designs; no photos) */
  design?: InviteDesign;
  /** the two names, shown in script */
  couple?: [string, string];
  headline?: string;
  story?: string;
  dress?: string;
  /** per function id: when and where exactly */
  details?: Record<string, FunctionDetails>;
  /** the WhatsApp message; {name}, {link} and {date} are filled in for each guest */
  waText?: string;
  /** a freeform card made in the card editor; when set, guests see it instead of the drawn design */
  card?: InviteCard;
}

/** A freeform invitation card, 1000 × 1400 units (5 × 7). Images are referenced by id; the pictures themselves stay
 *  on this device (IndexedDB) and travel to the server only when the RSVP link is created or updated. */
export interface InviteCard {
  w: number;
  h: number;
  bg: { color: string; color2?: string; image?: string; imageOpacity?: number };
  els: CardEl[];
  /** show each function's details (directions, add to calendar) under the card; default true */
  showDetails?: boolean;
}

export type CardFont = "cormorant" | "playfair" | "lora" | "cinzel" | "poppins" | "inter" | "manrope" | "pinyon" | "greatvibes";
export type CardOrnament = "kasavu" | "floral" | "temple" | "lamp" | "divider" | "mandala" | "leaves" | "frame" | "lotus" | "toran" | "bells" | "rings" | "paisley" | "rangoli" | "corner" | "sparkle" | "swirl" | "peacock";
export type CardShape = "rect" | "circle" | "line" | "arch" | "diamond" | "heart" | "star" | "hexagon";
export type CardMask = "none" | "round" | "circle" | "arch" | "diamond" | "heart" | "hexagon";

interface CardBase {
  id: string;
  /** the box's centre, in card units (like floor-plan items, so layout.ts's bounds and snapGuides apply) */
  x: number;
  y: number;
  w: number;
  h: number;
  /** degrees clockwise, about the box's centre */
  rot: number;
  opacity?: number;
  locked?: boolean;
  hidden?: boolean;
  /** elements sharing a group id select and move together */
  group?: string;
}

/** where a photo sits in its frame: the focus point (0–1 across and down) and the zoom (1–4) */
export interface CardCrop {
  x: number;
  y: number;
  zoom: number;
}

export type CardEl =
  | (CardBase & { t: "text"; text: string; font: CardFont; size: number; color: string; weight: 400 | 500 | 600 | 700; italic?: boolean; align: "left" | "center" | "right"; line: number; spacing: number })
  | (CardBase & { t: "image"; src: string; mask: CardMask; fit: "cover" | "contain"; ar?: number; crop?: CardCrop })
  | (CardBase & { t: "shape"; shape: CardShape; fill?: string; stroke?: string; strokeW?: number; radius?: number })
  | (CardBase & { t: "orn"; orn: CardOrnament; color: string; color2?: string });

export type InviteDesign = "kasavu" | "floral" | "temple" | "minimal";

export interface FunctionDetails {
  /** HH:MM, 24-hour */
  time?: string;
  venueName?: string;
  address?: string;
  /** a Google Maps link */
  map?: string;
}

export interface GuestList {
  guests: Guest[];
  rsvp?: RsvpSettings;
}

export type LayoutKind =
  | "round" | "rect" | "row" | "stage" | "mandap" | "dance" | "bar" | "buffet" | "entrance" | "dj" | "photo" | "wall" | "label"
  | "aisle" | "pillar" | "sofa" | "screen" | "plant" | "desk" | "gifts" | "kids"
  | "arch" | "flowerwall" | "light" | "lamp" | "speaker" | "genset" | "umbrella"
  | "curve" | "highboy" | "lowtable";

/** one thing on the floor plan, in metres from the room's top-left corner; x, y is its centre */
export interface LayoutItem {
  id: string;
  kind: LayoutKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** degrees, clockwise */
  rot: number;
  /** seats at a table or chair row */
  seats?: number;
  /**
   * which sides of a long or curved table have chairs: 1 the top (a curve's outer edge) only, 2 both long sides (the
   * default), 4 all round (a long table only)
   */
  sides?: 1 | 2 | 4;
  /** a curved table's sweep in degrees, 30–180 (90 when unset) */
  arc?: number;
  label?: string;
  /** can't be moved, resized or rotated until unlocked */
  locked?: boolean;
  /** hidden in the editor (Layers panel); still counted and exported */
  hidden?: boolean;
}

export interface VenueLayout {
  /** room size in metres */
  w: number;
  h: number;
  items: LayoutItem[];
  /** a venue drawing under the plan, to trace over (the image is in IndexedDB on this device) */
  backdrop?: Backdrop;
  /** how the 3D view is dressed and lit (src/lib/decor3d.ts); every field optional, unset reads as the default look */
  decor?: Decor3D;
}

export type DecorMood = "golden" | "candle" | "royal" | "garden" | "party" | "day";
export type ChairStyle = "gold" | "silver" | "white" | "crossback";
export type FlowerTone = "blush" | "white" | "marigold" | "red" | "purple";
export type FloorFinish = "stone" | "wood" | "marble" | "carpet";

export interface Decor3D {
  mood?: DecorMood;
  /** uplight colour against the walls, "#rrggbb" */
  uplight?: string;
  stringLights?: "off" | "warm" | "colour";
  /** table linen, wall drape and carpet colours, "#rrggbb" */
  linen?: string;
  chair?: ChairStyle;
  flowers?: FlowerTone;
  drape?: string;
  carpet?: string;
  floor?: FloorFinish;
  /** moving coloured beams over the dance floor */
  danceLights?: boolean;
  /** 0 sunrise, 0.5 midday, 0.85 sunset, 1 night */
  timeOfDay?: number;
}

export interface Backdrop {
  /** key of the image in the event-bridge-backdrops IndexedDB */
  imageId: string;
  /** top-left corner and size in room metres */
  x: number;
  y: number;
  w: number;
  h: number;
  /** 0.1–1 */
  opacity: number;
  /** the file's name, to say which drawing is missing on another device */
  name?: string;
  hidden?: boolean;
}

export type ProposalStatus = "draft" | "sent" | "accepted" | "lost";
