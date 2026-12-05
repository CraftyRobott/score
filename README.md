# College Scores

An independent, scores-first college athletics scoreboard for all divisions. This project is not affiliated with the NCAA.

## Current starter

- React 19 + TypeScript + Vite frontend
- Express proxy for an unofficial NCAA community scoreboard API
- Demo scoreboard data so the interface works without a provider
- Responsive light/dark interface, sport/division filters, favorites, search, and game detail modal
- PWA manifest

## GitHub Pages deployment

The frontend is configured as a static project site at `https://craftyrobott.github.io/score/`. Every push to `main` runs `.github/workflows/deploy-pages.yml`, builds the Vite app, and deploys `dist/` to GitHub Pages. The site uses the Cloudflare Worker for live NCAA scoreboard data; GitHub Pages itself cannot run the Express server.

## Run locally

Requirements: Node.js 20.19+ or 22.12+ and npm.

```powershell
npm.cmd install
Copy-Item .env.example .env
npm.cmd run dev
```

Open the Vite URL shown in the terminal (normally http://localhost:5173). Demo mode is the default.

## Menu Studio (Windows design tool)

Menu Studio is a separate developer tool. It runs locally on Windows and is not part of the public scores website. It edits the same portable JSON layout documents consumed by the website renderer.

**Quick start:**

1. Install Node.js 22 LTS (if it is not already installed).
2. Double-click `Start-Menu-Studio.bat` in the repository folder.
3. On the first run, the script installs project dependencies. It then opens Menu Studio at http://localhost:4174.
4. Use **Import** to open an existing `.layout.json` file, or start from the included Main Scoreboard layout.
5. Use **Export JSON** to save a layout, then replace the matching file under `src/layouts/` when you want the website to use it.

You can also launch it manually:

```powershell
npm.cmd install
npm.cmd run dev:studio
```

The first editor version includes a shared-renderer preview, phone/tablet/desktop canvas sizes, light/dark theme switching, a layer tree, component insertion, an inspector for common layout properties and theme tokens, layer ordering, undo/redo, and JSON import/export. Preview scores are sample data and do not make live API requests.

### Shared layout architecture

- Runtime renderer: `src/layouts/MenuRenderer.tsx`
- Portable schema: `src/layouts/types.ts`
- Starter screen: `src/layouts/defaultScoreboard.layout.json`
- Game-card collection: `src/layouts/scoreboardCards.layout.json`
- Editor: `studio/`

Layout files contain data only, never executable JavaScript. The app and editor use the same renderer so previews stay aligned with the live product. The game-card internals are currently a built-in renderer component; making every team row, score, and card detail an independent editable layer is a follow-up milestone.

## Live data service

The hosted site calls the Cloudflare Worker configured in the Pages workflow. The Worker proxies the unofficial community NCAA API, validates sport/division routes, and caches scoreboard responses for 30 seconds. The upstream project’s coverage and uptime are not guaranteed.

## Important data notes

- Preview/sample scores are fictional and visibly labeled in the app's demo mode.
- Sport/division options do not guarantee provider coverage.
- Box scores, play-by-play, standings, rankings, conference/team pages, and a verified coverage registry are follow-up work.

## Next milestones

1. Validate provider coverage across sports and divisions.
2. Expand Menu Studio's component-level editing, responsive overrides, and reusable design presets.
3. Rebuild remaining scoreboard screens using editor-compatible components.
4. Add date-aware scores, sport-specific score layouts, and deeper game data.
