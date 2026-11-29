# Backups and devices

## Where work lives
Event Bridge has no central database for planning work. Each person's work is saved **in their own browser, on their own device**:

| What | Where in the browser |
|---|---|
| Proposals and everything inside a wedding (functions, guests, checklist, coordination sheets, payments, floor plans, seating, 3D style) | Local storage |
| Enquiries, team tasks, vendors, questionnaires, standalone floor plans, packages, saved venue plans | Local storage |
| Expenses, proof screenshots, advances and handovers | IndexedDB |
| Floor-plan background drawings | IndexedDB |
| Company settings and brand look | Local storage |
| Theme, font, sidebar and 3D view choices | Local storage |

The only things stored on the server are what's been **shared**: Visualize files, web-page shares, Client Portals, and RSVP invitations and replies, all encrypted.

## What this means
- **Clearing the browser's site data deletes that device's work.** Tell the team never to use private or incognito windows for real work, and not to clear site data for your address.
- Each person should use one main device.
- **Back up weekly.** The Studio home reminds people after 7 days.

## Backing up
| What | How |
|---|---|
| All proposals and weddings | Proposal Studio → **Back up all** (one `.json` file) |
| CRM, Tasks, Vendors, Questionnaires | **Export** on each page |
| Company settings and brand look | Settings → Backup → **Export settings** |
| Expenses | Prepare a **handover** (a ZIP with the ledger, an Excel file, a PDF summary and the proof images) |

Keep backups in a shared company drive.

## Moving to a new device
1. On the old device, make the backups above.
2. On the new device, sign in, then **Import** each file in the same places.
3. Check a few proposals and weddings, then keep the old device's data until you're sure.

Importing never overwrites existing work silently: imported proposals get fresh references if a reference is already taken.

## Cloud sync
Sync across devices is on the roadmap. Until then, backups are the safety net.
