# Contributing to Summa

Start the [local site](README.md#run-locally), then try a calculation with both the keypad and keyboard. For bug reports, include the expression, angle unit, expected result and actual result. For layout issues, include your browser and window size.

## Code map

| File in `public/` | Responsibility |
| --- | --- |
| `index.html` | Page structure, controls, search and sharing metadata |
| `guide.html` | Static calculator guide and expression examples (`/guide`) |
| `manifest.webmanifest` | Web app manifest for home-screen and standalone installation |
| `theme.js` | Pre-paint theme loader from local storage |
| `style.css` | Theme variables, keypad layout and responsive styles |
| `app.js` | Input, menus, calculator state and preferences |
| `history.js` | Local calculation history, expiry and cross-window updates |
| `ui.js` | Function catalog and SVG icons |
| `keypad.js` | Key definitions, alternate labels and responsive geometry |
| `math.js` | Expression parser, derivatives, numeric functions and result formatting |
| `pretty.js` | Textbook-style drawing of expressions, cursor stops and template editing |
| `plot.js` | Canvas plots of functions, polar and parametric curves, shaded integrals, pan and zoom, tables |
| `sliders.js` | Sliders for the variables a graph reads, and their animation |

Keep calculations local and the published files self-contained. For new math functions, cover invalid inputs as well as a typical calculation. Check whether the function belongs in the **math** menu and [guide](docs/guide.md).

## Tests

No npm install is needed. Run the engine suite with Node.js 20 or later.

```sh
npm test
```

The optional end-to-end suite needs Python 3.10+ and Playwright. It starts a temporary loopback server and uses Chromium on PATH or Playwright's installed Chromium.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install playwright
python3 -m playwright install chromium
python3 tests/browser.py
```

The browser suite covers input, modes, history, pop-out, graph rendering, tables, and control visibility at 14 sizes. It also covers exact answers, constants, shaded integrals, sliders, and polar and parametric graphs. It checks copy icon alignment, repeat visits, history retention and storage fallback. It also simulates taps in a mobile Chromium viewport. Check touch behavior on your target devices before release.

## Before opening a pull request

- Describe the user-visible change and list the tests you ran.
- Include desktop and mobile screenshots for layout changes.
- If the interface changes significantly, update `public/preview.png`. This 1200 × 630 screenshot is used by social links and the README.
- Keep `public/license.txt` identical to the root MIT license so the downloadable site includes the notice.
