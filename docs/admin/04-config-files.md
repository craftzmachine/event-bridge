# Configuration files

The **Settings** page in the app covers most of what a company changes. Underneath it, the company defaults and team lists live in JSON files in `public/config/` (copied as they are to `config/` on the live site). They set the starting point for every device; Settings saved on a device are laid over them.

Edit a file, reload the page, and the change is live with no rebuild. If an edit has a mistake, the app shows a list of exactly what to fix instead of loading.

| File | Required | What it holds |
|---|---|---|
| `brand.json` | Yes | Company details, logo, contact, GSTIN, co-ordination and GST %, Excel colours, standard terms, payment plan, expense categories, who may manage staff advances |
| `catalog.json` | Yes | Event types, ceremony styles, proposal categories and every element you sell |
| `venues.json` | Yes | The Venue Directory |
| `packages.json` | No | Team packages: ready-made proposals to start from |
| `checklists.json` | No | The wedding checklist template |
| `questionnaires.json` | No | The team's questionnaires |
| `vendors.json` | No | A read-only team vendor list, alongside each person's own |

## What's on the Settings page, and what isn't
| On the Settings page | Only in the files |
|---|---|
| Company details and contact, logo, co-ordination % and label, GST %, balance due days, terms, categories and elements, **brand look** | Excel colours, payment plan, expense categories, advance managers, event types and ceremony styles, packages, checklists, questionnaires, team vendors, venues |

## `catalog.json`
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
- `defaultPrice: null` means **as per actuals**: shown, but not added to the total.
- `perGuest` (optional): the quantity per guest, so plates and chairs follow the guest count.
- `upgrades` are optional. For each one the salesperson chooses *No*, *Offer* (listed under Additional Options) or *Include* (added to the price).
- `id`s must be unique and shouldn't change once proposals use them.

**Adding a ceremony style** (for example Sikh): add `{ "id": "sikh", "label": "Sikh", "blurb": "…", "image": "…" }` to `ceremonyStyles`, then add `"sikh"` to the `ceremonyStyles` of the elements that apply (elements with `["*"]` already include it).

## `brand.json`
Company name, `logo` (a transparent PNG in `public/images/`, used in the app and embedded in Excel and PDF files), address, GSTIN, the point of contact, default co-ordination %, GST %, the Excel colours and the standard terms. Optional:
- `paymentPlan`: milestones as shares of the total including GST (otherwise 70% on booking, 30% a set number of days before the first event)
- `balanceDueDays`: how many days before the first event the balance falls due (7 if not set)
- `expenseCategories` and `companyExpenseCategories`: extra expense categories
- `advanceManagers`: who may issue and close staff advances (anyone, if not set)

## `venues.json`
Each venue has `id`, `name`, `type` (`hotel`, `resort` or `venue`), `area` and `city`, and optionally an address, star rating, phone, website, a `gallery` link, a description, event `spaces` (name, size, capacity, note), `verification` notes and `sources`.

**Every venue fact needs a source.** Don't add names, star ratings or capacities without one. Photos must show the actual venue and be licensed for commercial use (CC BY, CC BY-SA, CC0, public domain, the team's own, or with the venue's written permission). Each photo needs `photoAlt` and a `photoCredit` (author, licence, source), or the app won't load it. Team photos go in `public/images/venues/<venue id>.jpg`.

## The optional files
- `packages.json`: complete proposals (lines, functions) the team can start from in Proposal Studio.
- `checklists.json`: the tasks a new wedding checklist starts with, each due a number of days before (or after) the first event, owned by the team or the client.
- `questionnaires.json`: questionnaire templates (text, long text, choices, dates).
- `vendors.json`: a shared vendor list everyone sees, read-only.

If an optional file is missing, the app simply doesn't offer that list.

## Images
Catalogue images can be web addresses or files you add to `public/images/` (for example `"image": "images/hindu-wedding.jpg"`). Images from a new website must also be allowed in the site's Content-Security-Policy (`img-src` in `vercel.json`); ask your developer.
