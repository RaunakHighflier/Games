# Browser Games

A small collection of self-contained browser games written in plain HTML, CSS, and JavaScript. There is no build step: each game is a static folder that any web server can host.

## Games

| Game                | Folder                                       | Description                                                                 |
| ------------------- | -------------------------------------------- | --------------------------------------------------------------------------- |
| INSTANT: Arena Duel | [`instant-arena-duel/`](instant-arena-duel/) | 3D first-person arena shooter against a computer rival, built with Three.js |
| Snake               | [`snake-game/`](snake-game/)                 | Classic Snake on a 2D canvas, with timed bombs to avoid                     |

## Prerequisites

- A modern desktop browser (Chrome, Edge, Firefox, or Safari)
- Python 3 (or any other static file server) to serve the games locally
- Node.js 20 or newer and npm, only needed for linting and formatting
- An internet connection for INSTANT: Arena Duel, which loads Three.js and web fonts from a CDN

## Setup

```bash
git clone https://github.com/RaunakHighflier/Games.git
cd Games
npm install   # optional, installs ESLint and Prettier
```

## Run

Start a static server from the repository root:

```bash
npm start
# or, without Node.js:
python3 -m http.server 8000
```

Then open one of the games:

- INSTANT: Arena Duel: http://localhost:8000/instant-arena-duel/
- Snake: http://localhost:8000/snake-game/

## Configuration

The games run fully in the browser and need no environment variables, API keys, or backend services.

## Code quality

| Command                | Purpose                                    |
| ---------------------- | ------------------------------------------ |
| `npm run lint`         | Lint all JavaScript with ESLint            |
| `npm run format`       | Format all files with Prettier             |
| `npm run format:check` | Verify formatting without writing changes  |
| `npm run check`        | Run lint and the formatting check together |

The repository has no automated test suite. Verify changes by running `npm run check` and playing the affected game in a browser.

## Project structure

```text
.
├── instant-arena-duel/   # 3D arena shooter (ES modules, Three.js)
│   ├── index.html
│   ├── styles.css
│   └── game.js
├── snake-game/           # 2D Snake (classic script, Canvas API)
│   ├── index.html
│   ├── styles.css
│   └── game.js
├── eslint.config.js
├── package.json
└── README.md
```

Conventions: folders use `kebab-case`, and every game exposes the same three entry files (`index.html`, `styles.css`, `game.js`).

## Troubleshooting

| Problem                                                                              | Fix                                                                                                 |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| INSTANT: Arena Duel shows a blank page when opened by double-clicking `index.html`   | ES modules do not load over `file://`. Serve the folder over HTTP as described in [Run](#run).      |
| The arena never appears and the console shows a failed request to `cdn.jsdelivr.net` | Three.js is loaded from a CDN. Check your internet connection, proxy, or content blocker.           |
| `Address already in use` when starting the server                                    | Another process is using port 8000. Run `python3 -m http.server 8080` and use that port in the URL. |
| Changes do not show up after editing a file                                          | Hard-refresh the page (Ctrl+Shift+R, or Cmd+Shift+R on macOS) to bypass the browser cache.          |
| Keyboard input is ignored                                                            | Click the game area once so the page has keyboard focus.                                            |

## License

No license file is included yet. The code is shared for learning and experimentation.
