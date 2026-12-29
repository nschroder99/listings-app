# listings-app

Showing Assistant: https://nschroder99.github.io/listings-app/

- `index.html` is the whole app (screens, styles, syncing). Edit it directly; there is no build step for it.
- `vendor.js` is Preact and Supabase sign-in in one file. Rebuild only to update them: `cd tools && npm ci --ignore-scripts && npm run vendor`.
- `qr.js` (qrcode-generator 1.4.4) loads the first time someone downloads a QR code.
- `sw.js` keeps the app on each device. It opens the saved copy, then offers a reload when a newer version is published. **A new file the app needs must be added to its `SHELL` list.**
- Saving sends only changed fields through `save_listing_changes`; the page can't write the listings record directly. SQL: `crm-automation/supabase-listing-saves.sql`.
- Tests, on made-up listings and a private database: `cd tools && node test-saves.mjs` and `node test-app.mjs`.
