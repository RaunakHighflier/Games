# INSTANT — Arena Duel

A 3D first-person arena shooter built with HTML, CSS, JavaScript, and [Three.js](https://threejs.org/). Fight one computer rival in a closed combat pit.

## Run it

Because this game loads Three.js as an ES module, serve the folder over HTTP (opening `index.html` directly as a file may not work):

```bash
cd instant-arena-duel
python3 -m http.server 5173
```

Then visit http://localhost:5173

## Controls

- `↑` — move forward
- `↓` — move back
- `←` / `→` — turn
- `Space` — fire

## Features

- First-person camera with on-screen rifle and hands
- AI rival with Easy / Normal / Hard difficulty
- Combat HUD (health, timer, range, hits, weapon status)
- Victory / defeat screen with rematch options

## Project files

| File | Role |
|------|------|
| `index.html` | Page shell, intro, HUD, result screens |
| `styles.css` | Branding and UI styling |
| `game.js` | Arena, combat, AI, and rendering |

## License

This project is free to use for learning and experimentation.
