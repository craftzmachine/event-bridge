# Deploying the site

Event Bridge builds to a static site in `dist/` with relative paths, so it can be hosted anywhere. Client sharing needs the server functions in `api/`, which run on **Vercel**, so Vercel is the recommended host.

## Vercel (recommended)
1. Put the project in a GitHub repository.
2. In Vercel, **Add New → Project** and import the repository.
3. Framework preset **Vite**, build command `npm run build`, output directory `dist`.
4. Deploy. Every push to `main` now redeploys automatically.
5. Check under **Deployments** that the latest commit is live before testing a change.

`vercel.json` sets the site's security headers (including the Content-Security-Policy) and includes the files the PDF watermarking needs.

### Stop broken changes reaching the live site
GitHub Actions (`.github/workflows/ci.yml`) type-checks, tests and builds every push and pull request to `main`. Make it a gate:
- in Vercel → Settings → **Deployment Checks**, add the **CI** check as required, so production waits for it; or
- in GitHub → branch protection for `main`, require the CI check and merge changes through pull requests.

### Your own address
In Vercel → Settings → **Domains**, add your domain (for example `plan.yourcompany.in`) and follow the DNS steps shown.

## Other static hosts
Netlify, Cloudflare Pages, GitHub Pages or an internal web server all work:
```bash
npm ci
npm run build
```
Upload the contents of `dist/`. Everything works except client sharing, which says it can't reach the sharing service. Copy the security headers from `vercel.json` into your host's header settings.

## Requirements
- **Node 20 or newer** to build (CI uses Node 22).
- Browsers: current Chrome, Edge, Safari or Firefox, on desktop, tablet or phone.

## After deploying
1. Open the site and sign in.
2. Open **Settings** and set up the company (see [Company settings](../user-guide/admin-setup.md)).
3. Set up [client sharing](02-sharing.md).
4. Open `#/docs` on your address: this documentation is published with the site.

## Updating
Push to `main` (or upload a new `dist/`). People's work is in their own browsers and isn't touched by an update. A change to the shape of saved data is always read in a way that keeps older saved work working.
