# Admin & setup guide

For the person who hosts Event Bridge for a company: putting it online, turning on client sharing, managing team accounts, and the configuration files behind the Settings page.

Day-to-day company settings (details, brand look, logo, terms, catalogue) are done in the app; see [Company settings](../user-guide/admin-setup.md) in the user manual.

## Setting up, in order
1. [Deploying the site](01-deploy.md): Vercel (recommended) or any static host
2. [Client sharing](02-sharing.md): the private file store, Redis and secrets behind Visualize Proposal, web-page shares, the Client Portal and RSVP links
3. [Team accounts](03-accounts.md): adding, changing and removing people
4. [Configuration files](04-config-files.md): `brand.json`, `catalog.json`, venues, packages, checklists, questionnaires, vendors
5. [Backups and devices](05-backups.md): where work lives and how to move it
6. [Security and privacy](06-security.md): what is protected, how, and the limits
7. [Troubleshooting](07-troubleshooting.md): common problems and their fixes

## What you're running
| Part | What it is | Needs |
|---|---|---|
| **The site** | A static web app: HTML, CSS and JavaScript. All planning work is saved in each person's browser. | Any static host |
| **The sharing API** | Small server functions under `/api/` for sign-in on the server, client shares, the Client Portal and RSVP | Vercel Functions, a private Vercel Blob store, Upstash Redis |
| **Configuration** | JSON files in `config/` that set the company defaults, catalogue and team lists | Editable on the host; no rebuild |

Without the sharing API, everything except sharing works: proposals, events, expenses, floor plans, PDFs and Excel files.

## Checklist for a new company
- [ ] Site deployed and opening on your address
- [ ] Sharing set up and tested with a test file in a private window
- [ ] Every team member has an account, and has signed in once
- [ ] Company settings done on one device (details, brand look, logo, money, terms, catalogue) and exported
- [ ] Settings imported on each team device
- [ ] A weekly backup habit agreed
