# Server API

Twelve Vercel Functions, each a one-line file in `api/` that wraps a handler from `server/`:
```ts
export default { fetch: route(handler) };
```
Handlers take `(req, deps)`, so tests run them against in-memory storage (`memoryKv`, `memoryFiles` in `server/store.ts`).

## Endpoints
| Path | Methods | Who | Handler | What it does |
|---|---|---|---|---|
| `/api/staff/login` | POST | anyone | `staffLogin` | Checks email and password against `STAFF_ACCOUNTS`, sets the staff session cookie; locks after 5 failures |
| `/api/staff/me` | GET | staff | `staffMe` | Confirms the staff session (used by server-only sign-in) |
| `/api/staff/logout` | POST | staff | `staffLogout` | Ends the staff session |
| `/api/shares` | GET, POST, PUT, DELETE | staff | `shares` | Lists shares with views and client answers; creates a share (file, web page or portal); refreshes a portal in place; revokes |
| `/api/staff/rsvp` | GET, POST, PUT, DELETE | staff | `rsvpLinks` | RSVP invitations: create, refresh, read replies, turn off |
| `/api/view/unlock` | POST | client | `unlock` | Checks a share's password, sets the viewer cookie |
| `/api/view/doc` | GET | viewer | `viewDoc` | The share's header: kind, title, pages, Excel grid, page snapshot or portal |
| `/api/view/page` | GET | viewer | `viewPage` | One watermarked page image of a PDF share |
| `/api/view/respond` | POST | viewer | `viewRespond` | The client's decision: approved or changes, with a comment |
| `/api/view/answers` | POST | viewer | `viewAnswers` | The family's questionnaire answers from the Client Portal |
| `/api/view/lock` | POST | viewer | `viewLock` | Ends the viewer session |
| `/api/rsvp` | POST | guest | `rsvpRespond` | Reads an invitation (`{token, code?}`) and, with `reply`, saves a reply |

Viewer endpoints live under `/api/view/`, which is the viewer cookie's path. RSVP uses no cookie.

## Rules every handler keeps
- Every proposal or page response re-checks the viewer session, that it belongs to **that** share, and that the share isn't expired or revoked.
- Unknown, wrong, expired and revoked links get the **same** 401 message; wrong RSVP codes, unknown and turned-off links the same 404.
- State-changing requests pass `assertSameOrigin`.
- Stored files and replies are AES-GCM encrypted.
- Clients only ever receive watermarked WebP page images, a values-only Excel grid, or a cleaned snapshot, never an uploaded original or formulas.
- Inputs from the browser are re-validated field by field (`validatePage`, `validatePortal`, `validateInvite`, `cleanReply`, `cleanAnswers`), with size caps and rate limits per IP.

## Configuration
| Variable | |
|---|---|
| `SESSION_SECRET`, `FILE_ENCRYPTION_KEY`, `STAFF_ACCOUNTS` | From `scripts/visualize-setup.mjs` |
| `BLOB_READ_WRITE_TOKEN` | Set by connecting a private Blob store |
| `UPSTASH_REDIS_REST_*` or `KV_REST_API_*` (optionally prefixed, with `VISUALIZE_REDIS_PREFIX`) | Set by connecting Upstash |
| `VISUALIZE_STORE=memory` | Local development only |
| `VITE_SERVER_SIGNIN=1` | Build-time switch for server-only sign-in |

Without storage, every endpoint answers 503 "isn't set up".

## Conventions
- **ESM with `.js` imports.** Server files import `"./deps.js"`, because Vercel runs them as Node ESM.
- **Never import from `src/`** in `server/` or `api/`: its extensionless imports fail at runtime. Where browser and server need the same rule (password normalisation, reply cleaning, invite details), it's duplicated and kept in step, with tests on both sides.
- Password hashes use `:` separators (`scrypt:N:r:p:salt:hash`), because Vite's dotenv expansion mangles `$`.

## Adding an endpoint
1. Write the handler in `server/` taking `(req, deps)`, using `assertMethod`, `assertSameOrigin` for writes, and the session helpers.
2. Add `api/<path>.ts` with the one-line wrapper. Viewer endpoints go under `api/view/`.
3. Test it in `server/*.test.ts` with the memory stores.
4. Update the endpoint count in the test that asserts it (12 today) and this table.
