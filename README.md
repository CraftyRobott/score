# College Scores

An independent, scores-first college athletics scoreboard for all divisions. This project is not affiliated with the NCAA.

## Current starter

- React 19 + TypeScript + Vite frontend
- Express proxy for an unofficial NCAA community scoreboard API
- Demo scoreboard data so the interface works without a provider
- Responsive light/dark interface, sport/division filters, favorites, search, and game detail modal
- PWA manifest

## GitHub Pages deployment

The frontend is configured as a static project site at `https://craftyrobott.github.io/score/`. Every push to `main` runs `.github/workflows/deploy-pages.yml`, builds the Vite app, and deploys `dist/` to GitHub Pages. The site can use demo data or a separately deployed Cloudflare Worker for live NCAA scoreboard data; GitHub Pages itself cannot run the Express server.

If Pages has not been enabled for this repository yet, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**. Then check the **Actions** tab for the deployment URL.

## Run locally

Requirements: Node.js 20.19+ or 22.12+ and npm.

```powershell
npm.cmd install
Copy-Item .env.example .env
npm.cmd run dev
```

Open the Vite URL shown in the terminal (normally http://localhost:5173). Demo mode is the default.

Set `VITE_DATA_MODE=ncaa` in `.env` to use the local Express proxy. The proxy caches each sport/division response for 30 seconds. For the hosted site, deploy the Worker in `worker/` with `npx wrangler login` and `npx wrangler deploy`. Then add these repository Actions variables under **Settings → Secrets and variables → Actions → Variables**:

- `VITE_DATA_MODE` = `ncaa`
- `VITE_API_BASE_URL` = the Worker URL, for example `https://college-scores-api.<your-subdomain>.workers.dev`

The Pages workflow reads these variables at build time. Leave `VITE_DATA_MODE` unset (or set it to `demo`) until the Worker has been deployed and its `/api/health` endpoint responds successfully. The Worker only allows browser origins from the production Pages site and local Vite development servers, validates sport/division paths, and caches each scoreboard response for 30 seconds. The upstream is an unofficial community project; coverage and uptime are not guaranteed.

## Menu Studio architecture

The first shared renderer is now in `src/layouts/MenuRenderer.tsx`. The active scoreboard game-card collection is rendered from `src/layouts/scoreboardCards.layout.json`, so its layout-level styles are data-driven instead of being duplicated in the app page. The schema is defined in `src/layouts/types.ts`.

The next editor milestone is a visual layer tree and inspector that edits these same JSON documents. The current game-card internals are still a built-in renderer component; exposing their internal team rows and controls as independently editable layers is planned follow-up work.

### Design rules

- Keep scoreboard fetching and state in the app/data layer, never in visual components.
- Layout documents contain data only, not executable JavaScript.
- Bindings are property paths into a typed preview context.
- Stable node IDs support selection, undo/redo, and layer operations.
- App preview and editor preview must use the same renderer.

## Architecture direction: editor-first menus

The menu system is being designed around a strict separation between **application data**, **screen layout**, and **rendering**. The scoreboard provides typed game/team data; a layout describes visual structure and styling; a renderer combines the two. The planned Menu Studio will edit layouts visually and export/import portable JSON design files. Menu components should never own score-fetching or game-state logic.

Planned editor capabilities:

- Responsive canvas previews for phone, tablet, and desktop
- Component/layer tree with reorder, visibility, lock, and grouping
- Reusable components for navigation, headers, score cards, tabs, text, images, and containers
- Inspector controls for sizing, spacing, typography, color, borders, alignment, and effects
- Data bindings for team names, logos, scores, status, clock, and sport metadata
- Light/dark theme tokens and JSON import/export

## Important data notes

- Demo scores are fictional and visibly labeled.
- Sport/division options in the UI do not guarantee provider coverage.
- Date navigation currently refreshes the selected scoreboard but the initial provider route is not yet date-aware.
- Box scores, play-by-play, standings, rankings, conference/team pages, and verified coverage registry are follow-up work.

## Next milestones

1. Validate provider coverage across sports and divisions.
2. Introduce a typed, data-driven screen/layout schema and renderer.
3. Build Menu Studio against that same schema.
4. Rebuild the scoreboard screens using editor-compatible components.
5. Add date-aware scores, sport-specific score layouts, and deeper game data.
