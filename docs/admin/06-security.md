# Security and privacy

## Sign-in
- Passwords are never stored in plain text: the server keeps scrypt hashes, the browser list SHA-256 hashes.
- Server sign-in locks an account for 15 minutes after 5 wrong passwords.
- Sessions last 12 hours. A person removed from the account lists is signed out on their next visit.
- The browser-only check is a gate, not strong security; see [Team accounts](03-accounts.md#extra-protection).

## Shared proposals (Visualize, web pages, Client Portal)
| | |
|---|---|
| **Links** | A 256-bit random code that can't be guessed. Browsers don't send it to servers or in referrers, and only a keyed hash of it is stored. |
| **Passwords** | scrypt hashes. A link locks for 15 minutes after 5 wrong passwords, each network gets 30 attempts an hour, and failures are slowed down. Unknown, wrong, expired and revoked links all get the same message. |
| **Server checks** | Every request for a proposal checks, on the server, a valid viewer session for *that* share and that it hasn't expired or been revoked. Requests that change anything must come from the site itself. |
| **Files** | In a **private** store, **encrypted with AES-256-GCM**. The original is never sent to a client: PDFs become watermarked page images, Excel files a values-only grid with no formulas. |
| **Browser** | No-store caching, a strict Content-Security-Policy, and the site can't be framed by others. |
| **Viewer** | No download links; right-click, dragging, selection, copy, Ctrl/⌘+P and Ctrl/⌘+S are blocked; printing gives a blank page. |
| **Screen capture** | Print Screen (and ⌘⇧3/4/5 when macOS lets it through) shows a "Screen capture blocked" popup and blanks the page. The proposal hides when the window loses focus. |

### What no website can prevent
- **Screenshots and screen recording.** Browsers give web pages no screenshot signal on Android or iOS, and only some keys on desktops. A phone camera can't be stopped by anything. The watermark with the client's name is the main deterrent.
- **Developer tools** can save what's on screen. Nothing beyond what's on screen is ever sent.
- **A client can pass on the link and password.** Expiry, revocation, view counts and the watermark limit the damage.

## What clients never see
Shared proposals, the Client Portal and RSVP pages are built from a cleaned copy that leaves out:
- internal **costs and margins**
- the client's **budget**
- **team tasks**, the coordination sheet and internal notes
- the **guest list** (an RSVP link shows one household only)

## Guests and RSVP
Invitations and replies are stored encrypted. Each household's personal link shows only their own invitation. Replies are refused after the reply-by date, rate-limited, and checked against the invitation.

## Data on devices
Planning work stays in each person's browser (see [Backups and devices](05-backups.md)). Lock devices with a PIN or password, and sign out on shared computers.

## Keys to protect
| Secret | If it leaks | If it's lost or changed |
|---|---|---|
| `FILE_ENCRYPTION_KEY` | Shared files could be decrypted by someone who also has the storage | Every shared file and reply becomes unreadable |
| `SESSION_SECRET` | Sessions could be forged | Everyone is signed out (harmless) |
| `STAFF_ACCOUNTS` | Hashes could be attacked offline (use long passwords) | Nobody can sign in on the server until it's restored |

Keep them only in Vercel's environment variables and a password manager.
