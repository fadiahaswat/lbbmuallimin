# LBB Mu'allimin 2027 security checks

This project uses a public GitHub Pages frontend and an Apps Script Web App
with a private Google Sheet/Drive backend. The Google client ID and Web App
endpoint are public configuration, not secret API keys. Never expose service
credentials, OAuth tokens, internal folder IDs, or student records in the
frontend or commit history.

- Run `npm run audit:security`, `npm run test:security`,
  `npm run test:backend`, and `npm run build` before releasing.
  Run the browser tests with `CHROME_BIN` pointing to a supported browser
  where the default Chrome installation is unavailable.
- Keep the database and private attachment folders restricted. Confirm
  legacy attachment ACLs and test access with an authorized participant before
  changing legacy file sharing. Test using synthetic data where possible.
- Preserve daily private database snapshots; verify folder and copy
  permissions. Test restoration in a separate copy, never the live database.
  The database backup does not copy every Drive attachment or deployed
  Apps Script configuration.
- Google handles passwords and MFA; the server verifies Google identity
  and issues opaque application tickets. Treat client-side session storage
  as sensitive, and revoke tickets on sign-out or role change.
- App Script's request throttles are best-effort, not an IP-based firewall.
  Upload signatures and size limits are not malware scanning.
- Production Pages uses a restrictive script CSP meta (custom HTTP response
  headers are not configurable on this hosting setup), HTTPS, and no debug
  console. For local LAN development, opt in using `LBB_DEV_LAN=1` in a
  trusted network only.
- Keep any old credentials retired; rotate actual exposed secrets before
  considering coordinated history rewriting.
- Do not deploy changes to the scoring system or jury rules together with
  security fixes. Release frontend and backend only after review and
  authorized smoke tests.
