# Team accounts

There's no sign-up: Event Bridge opens only for the accounts you add. Each account is a work email and a password, and **no password is ever stored in plain text**, only a hash of it.

## The two account lists
| List | Where | Used for |
|---|---|---|
| **Server list** | The `STAFF_ACCOUNTS` environment variable on Vercel, made by `scripts/visualize-setup.mjs` (scrypt hashes) | Sign-in when sharing is set up; staff actions on shares |
| **Browser list** | `src/auth/auth.ts` in the code (SHA-256 hashes) | Sign-in where the server isn't available, and keeping a session after a reload |

Until you switch to [server-only sign-in](#server-only-sign-in), **keep both lists in step**: an account must be in `STAFF_ACCOUNTS` to sign in, and in `src/auth/auth.ts` to stay signed in after a reload. If someone is only in the browser list, sign-in tells them they're missing from the server list.

## Adding or changing an account
1. **Server list:** run `node scripts/visualize-setup.mjs`, enter every account (existing ones too), and replace `STAFF_ACCOUNTS` on Vercel with the new value.
2. **Browser list:** compute the account's hash and add it to the list in `src/auth/auth.ts`:
   ```bash
   node -e "console.log(require('crypto').createHash('sha256').update('parinay-proposals:' + process.argv[1].toLowerCase() + ':' + process.argv[2]).digest('hex'))" name@example.com 'the-password'
   ```
3. Commit, push, and let Vercel redeploy (environment variables take effect on the next deployment).
4. Send the person the site address, and the password **separately** (for example by phone).

Emails aren't case-sensitive; passwords are. Stray spaces, invisible characters and full-width look-alikes from phone keyboards are ignored.

## Removing someone
Take them off both lists and redeploy. They're signed out the next time they open the site.

## Sessions and lock-outs
- A session lasts **12 hours** on a device, or until **Sign out**.
- On the server, an account locks for **15 minutes** after 5 wrong passwords.
- In the browser, sign-in pauses for 30 seconds after 5 wrong attempts.

## Good passwords
Use long passphrases (four or more words). The browser list can be guessed offline from the published code if a password is short; the server list uses scrypt, which is far slower to guess. Never put a plain password in the code, in a document or in a chat with the site link.

## Server-only sign-in
Recommended once sharing works on the live site. With it on, only `STAFF_ACCOUNTS` can sign in, and the site asks the server on each visit whether the session is still valid.

1. Make sure **every** team account is in `STAFF_ACCOUNTS`, with long passwords.
2. Check each person can sign in and open **Visualize Proposal** on the live site.
3. In Vercel → Settings → Environment Variables, add `VITE_SERVER_SIGNIN` = `1` (Production) and redeploy. It's read at build time, so it only takes effect after a new deployment.
4. Later, remove the hashes from `src/auth/auth.ts` in a separate change.

To undo, delete the variable and redeploy. If the server can't be reached while it's on, sign-in says it's unavailable; anyone already signed in keeps working.

## Extra protection
The browser check keeps casual visitors out but isn't strong security on its own. For anything sensitive, put the whole site behind your host's protection as well (for example Vercel Password Protection, Cloudflare Access or Netlify password protection).
