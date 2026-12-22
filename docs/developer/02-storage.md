# State and storage

## localStorage keys
| Key | Holds | Code |
|---|---|---|
| `proposal-builder.proposals.v1` | Every proposal, with its functions, guests, checklist, coordination sheets, payments, layouts, seating and decor | `src/state/proposals.ts` |
| `proposal-builder.session.v1` | The signed-in email and expiry | `src/auth/auth.ts` |
| `proposal-builder.appearance.v2` | Theme and font (v1 is read only for its font) | `src/state/appearance.ts` |
| `event-bridge.settings.v1` | Company settings: brand overrides, catalogue, brand look | `src/state/settings.ts`, `src/state/brandLook.ts` |
| `event-bridge.sidebar.v1` | `collapsed` or `open` | `src/components/AppShell.tsx` |
| `event-bridge.leads.v1` | CRM enquiries | `src/state/crm.ts` |
| `event-bridge.tasks.v1` | Team tasks | `src/state/tasks.ts` |
| `event-bridge.vendors.v1` | The vendor rolodex | `src/state/vendors.ts` |
| `event-bridge.questionnaires.v1` | Questionnaire templates | `src/state/questionnaires.ts` |
| `event-bridge.floor-plans.v1` | Standalone floor plans | `src/state/floorPlans.ts` |
| `event-bridge.flows.v1`, `event-bridge.flow-templates.v1` | Event Flow: flows not tied to a wedding, and saved templates (a wedding's flow is `Proposal.flow`) | `src/eventflow/state/flows.ts` |
| `event-bridge.layouts.v1` | Saved venue layouts | `src/state/layouts.ts` |
| `event-bridge.packages.v1` | The planner's own packages | `src/state/packages.ts` |
| `event-bridge.costs.v1`, `event-bridge.min-margin.v1` | Internal cost sheet and minimum margin | `src/state/costs.ts` |
| `event-bridge.expense-categories.v1`, `event-bridge.expense-last-book.v1` | Custom expense categories, last ledger used | `src/state/expenses.ts`, `src/pages/Expenses.tsx` |
| `event-bridge.plan-view.v1` | Floor-plan view options (look, rulers, 2D/3D, mood, quality, labels, colour by) | `src/components/layout/planView.ts` |
| `event-bridge.plan-tutorial.v1` | Floor-plan tutorial progress | `src/components/layout/PlanTutorial.tsx` |
| `event-bridge.quest.v1` | Wedding Quest progress | `src/lib/quest.ts` |
| `event-bridge.checklist-view.v1` | Checklist view choice | `src/components/Checklist.tsx` |
| `event-bridge.setup-hidden.v1` | The Dashboard's setup guide hidden | `src/components/SetupGuide.tsx` |
| `event-bridge.last-backup.v1` | When "Back up all" last ran | `src/state/proposals.ts` |

## IndexedDB
| Database | Stores |
|---|---|
| `event-bridge` (version 2) | `expenses`, `proofs`, `sent`, `received`, `advances` |
| `event-bridge-backdrops` | Floor-plan background images |

## Rules for saved data
- **Old data must keep reading.** Every new field on `Proposal`, `Line` or a list item is optional, and code reads it with a fallback (`proposalStatus(p)`, `eventDates(p)`, `fnOf(p, l)`, `sheetFor(p, fn)`…).
- **Update functionally.** Use `useProposals().update(id, fn)` or the Builder's `set((cur) => patch)`; reading from a render closure loses quick successive edits.
- **Validate what comes in.** Imports and saved settings go through validators; anything invalid is dropped or set aside, never trusted.
- **Clients never get internal fields.** `pageSnapshot` and `portalSnapshot` build a new object field by field; tests check costs, guests, checklists and coordination sheets never appear.
- **Bump the key version** only for a breaking change, and read the old key once to migrate.

## On the server
Redis holds share records, sessions, rate limits and RSVP replies (each reply under its own key). The Blob store holds each share as two encrypted blobs: the original and the viewer bundle. Nothing on the server is readable without `FILE_ENCRYPTION_KEY`.
