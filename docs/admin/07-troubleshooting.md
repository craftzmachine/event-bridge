# Troubleshooting

## The app shows a list of errors instead of loading
A configuration file in `config/` has a mistake. The list says what is wrong and where, for example *Element "nikah-stage" has unknown category "decor"*. Fix it, save and reload. A JSON syntax error (a missing comma or quote) is reported as *catalog.json is not valid JSON*; paste the file into a JSON checker to find the line.

## A message at the top of Settings says something was set aside
A setting saved on this device no longer matches the files (for example a catalogue category was removed from `catalog.json`). The app keeps working with the files. Open Settings, fix the section and save, or **Backup → Reset to original**.

## "Sharing isn't set up" / RSVP links aren't available
The sharing API has no storage or secrets yet. Follow [Client sharing](02-sharing.md), then redeploy. Environment variables only take effect after a new deployment.

## "REDIS_URL already exists" when connecting Upstash
Connect it with the environment variable prefix `VIZ` and add `VISUALIZE_REDIS_PREFIX` = `VIZ`. See [Client sharing](02-sharing.md).

## Someone can't sign in
- Check the email is spelled the same as in the account lists; passwords are case-sensitive.
- "Missing from the server list": add them to `STAFF_ACCOUNTS` and redeploy. See [Team accounts](03-accounts.md).
- Locked after wrong passwords: wait 15 minutes.
- Signed out after a reload: they're in `STAFF_ACCOUNTS` but not in the browser list. Add them to both, or switch to server-only sign-in.

## Someone's work has disappeared
Work is saved in the browser on that device. Check they're on the same device, the same browser and not in a private window. If the site data was cleared, restore from their last backup (see [Backups and devices](05-backups.md)).

## A shared file says it can't be read
`FILE_ENCRYPTION_KEY` was changed after it was shared. Put the old key back, or share the file again.

## The 3D view is slow or blank
Choose **Standard** quality in the 3D view. On very old computers or with graphics acceleration turned off in the browser, 3D may not be available; the 2D plan always works.

## Fonts look different from the brand look
The brand look's fonts load from Google Fonts. On a network that blocks it, the app falls back to similar system fonts. Check the **Aa** font switch is on **Classic**.

## Images from a new website don't show
The site's Content-Security-Policy only allows images from known hosts. Use images in `public/images/`, or ask your developer to add the host to `img-src` in `vercel.json`.

## The latest change isn't live
In Vercel → **Deployments**, check the latest commit built successfully and is marked Production. If CI is required, a failed check holds the deployment.
