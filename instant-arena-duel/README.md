# INSTANT: Arena Duel

A 3D first-person arena shooter built with HTML, CSS, JavaScript, and [Three.js](https://threejs.org/). Fight one computer rival in a closed combat pit.

## Prerequisites

- A modern desktop browser with WebGL enabled
- Python 3 (or any static file server)
- An internet connection: Three.js 0.170.0 and the web fonts are loaded from a CDN

## Run

The game loads Three.js as an ES module, so it must be served over HTTP. Opening `index.html` directly from disk does not work.

```bash
cd instant-arena-duel
python3 -m http.server 5173
```

Then visit http://localhost:5173

## Controls

| Key       | Action       |
| --------- | ------------ |
| `↑`       | Move forward |
| `↓`       | Move back    |
| `←` / `→` | Turn         |
| `Space`   | Fire         |

## Features

- First-person camera with on-screen rifle and hands
- AI rival with Easy, Normal, and Hard difficulty
- Combat HUD (health, timer, range, hits, weapon status)
- Victory and defeat screens with rematch options

## Project files

| File         | Role                                   |
| ------------ | -------------------------------------- |
| `index.html` | Page shell, intro, HUD, result screens |
| `styles.css` | Branding and UI styling                |
| `game.js`    | Arena, combat, AI, and rendering       |

See the [repository README](../README.md) for linting, formatting, and troubleshooting.
