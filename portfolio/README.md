# Claudiu Ghise — Portfolio CMS v2

The application lives in this directory. The repository root contains the older CMS. Use Node.js 24 and run these commands from this directory on a development machine.

```sh
npm ci --include=optional
npm test
npm run setup
npm start
```

Open http://127.0.0.1:3080/admin/ and sign in as admin with the password printed during the first setup. Use Securitate for two-factor authentication. On Windows, Porneste.cmd also starts the local app.

A clean installation loads the five example projects from seed. Add a CV through the admin interface and fill in the legal information before publishing. The repository excludes private files, live uploads and the database.

## Existing PM2 installation

The application directory is /opt/claudiu-portfolio. Only deploy the contents of this portfolio directory. Keep DATA_DIR=/var/lib/claudiu-portfolio, NODE_ENV=production, PORT=3080 and the Node 24 interpreter configured in PM2. The systemd files in deploy schedule daily backups only. Keep an encrypted backup on a separate device.

Creating or pushing a branch does not deploy changes. The deployment script expects a clean, synchronized main checkout; review and merge develop into main before the next deployment. Do not initialize a new database or reset the existing account when updating the running instance.
