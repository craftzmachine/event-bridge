# Client sharing

Sharing powers four features: **Visualize Proposal** (protected, view-only PDF or Excel links), proposals shared as a **web page**, the **Client Portal**, and **RSVP links**. All of them use the small server part of Event Bridge, which needs three things on Vercel: a private file store, a Redis database, and three secrets.

## Cost
It runs on Vercel's free Hobby plan at a sales team's volume: Blob 1 GB, with 10,000 reads and 2,000 writes a month; Upstash Redis 500K commands a month. Vercel's terms limit Hobby to non-commercial use, so a business should use **Pro**.

## Setting it up
1. **Private file store.** Vercel → your project → **Storage** → **Create** → **Blob**. Set access to **Private** and connect it to the project (Production).
2. **Redis.** **Storage** → **Create** → **Upstash for Redis**. Choose the Free plan and the region nearest your team (Mumbai for India). When connecting it, set the **environment variable prefix** to `VIZ`, then add the variable `VISUALIZE_REDIS_PREFIX` = `VIZ`.
   - The prefix avoids the "REDIS_URL already exists" error when the project already has a Redis variable. Without a prefix, the standard `KV_REST_API_*` or `UPSTASH_REDIS_REST_*` names work too.
3. **Secrets and staff accounts.** On your computer, in the project folder, run:
   ```bash
   node scripts/visualize-setup.mjs
   ```
   Type each staff email and password at the hidden prompt. It prints three values: `SESSION_SECRET`, `FILE_ENCRYPTION_KEY` and `STAFF_ACCOUNTS`. Add them under Vercel → Settings → **Environment Variables** (Production). Add **every** team account.
4. **Redeploy** (Deployments → ⋯ → Redeploy).
5. **Test:** sign in, upload a test PDF in Visualize Proposal, and open the link in a private window with the password.

> **Keep `FILE_ENCRYPTION_KEY` safe.** Every shared file and RSVP reply is encrypted with it. Changing or losing it makes them all unreadable.

Until step 3 is done, Visualize Proposal and RSVP links say they aren't set up, and sign-in uses the browser's own account list.

## Trying it on your own computer
```bash
node scripts/visualize-setup.mjs --dev
npm run dev
```
`--dev` writes a `.env.local` (never committed) that keeps files and sessions in memory, so sharing works locally without Vercel storage.

## Limits clients and staff will notice
| | Limit |
|---|---|
| Files | PDF or `.xlsx`, up to 4 MB; PDFs up to 30 pages |
| Links | Last 7, 30 or 90 days; can be revoked at any time |
| Client session | Up to 2 hours, or 30 minutes idle |
| Wrong passwords | A link locks for 15 minutes after 5 wrong passwords; each network gets 30 attempts an hour |
| Client answers | Approve or Request changes, with a note up to 1,000 characters |

## Turning on server-only sign-in
Once sharing works on the live site, staff sign-in is checked on the server against `STAFF_ACCOUNTS`. You can then switch off the browser fallback entirely; see [Team accounts](03-accounts.md#server-only-sign-in).
