# Deployment

The app is a static site. Every path is relative, so it works from any folder, a GitHub Pages project URL, or `file://`.

**Files the site needs**

- `index.html`
- `css/style.css`
- `dist/app.js`

`dist/app.js.map` is optional. Nothing else is fetched at runtime.

## GitHub Pages

1. Push the repository; `dist/app.js` is committed.
2. On GitHub, open **Settings → Pages**.
3. Set **Source** to *Deploy from a branch*, choose branch `main`, and folder `/ (root)`.
4. Wait for the deployment, then open `https://<user>.github.io/<repository>/`.

Mission links work on Pages, for example:

- `…/index.html?mission=vaccination`
- `…/index.html?mission=plants&pathway=higher`
- `…/index.html?stop=ph_engulf&intro=0`

## From the release ZIP

1. Unzip `immune-expedition-pages.zip`. It holds the same files as the repository's site: `index.html`, `css/`, `dist/app.js`, `README.md`, `docs/` and `LICENSE`.
2. Then do one of the following:
   - Upload the folder to any web server or VLE that serves static files.
   - Open `index.html` directly. Journal export by HTML download may be blocked by some browsers from `file://`; *Print / save as PDF* still works.

## Rebuilding

```bash
npm install
```

```bash
npm run build
```

```bash
npm test
```

## Data and privacy

- **Local storage only.** Progress and settings are stored in the browser's `localStorage` under keys that begin with `immuneExpedition.`. There are no cookies or analytics, and nothing is sent to a server.
- **Shared computers.** To clear a pupil's progress, use **Settings → Reset…**, or clear the site's data in the browser.

## School networks

- **No external services.** The app needs no CDN, font service or API, so it works behind restrictive filters once the files are served.
- **WebGL must be enabled.** If it is disabled by policy, the app explains how to fix it.
