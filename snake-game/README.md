# Snake

A small browser Snake game built with HTML, CSS, and JavaScript on the Canvas API. Eat food to grow and speed up, and avoid the purple bombs that appear and vanish on a timer.

## Prerequisites

- A modern desktop browser
- Optional: Python 3 (or any static file server)

## Run

Open `index.html` in your browser, or serve the folder locally:

```bash
cd snake-game
python3 -m http.server 8000
```

Then visit http://localhost:8000

## Controls

| Key                           | Action                  |
| ----------------------------- | ----------------------- |
| Arrow keys or `W` `A` `S` `D` | Move                    |
| `Space`                       | Restart after game over |

## Project files

| File         | Role                                         |
| ------------ | -------------------------------------------- |
| `index.html` | Page shell, score display, and canvas        |
| `styles.css` | Layout and styling                           |
| `game.js`    | Game loop, input, food, bombs, and rendering |

See the [repository README](../README.md) for linting, formatting, and troubleshooting.
