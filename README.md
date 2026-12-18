<p align="center">
  <a href="https://summa.page/"><img src="public/favicon.svg" width="64" alt="" /></a>
</p>

<h1 align="center">Summa</h1>

<p align="center">A free scientific and graphing calculator that fits your browser window.</p>

<p align="center">
  <a href="https://summa.page/">Open Summa</a> ·
  <a href="docs/guide.md">Calculator guide</a> ·
  <a href="CONTRIBUTING.md">Contribute</a> ·
  <a href="LICENSE">MIT license</a>
</p>

[![Summa in the Sky Blue theme evaluating the sine of π divided by six](public/preview.png)](https://summa.page/)

Type an expression or tap a key. Summa opens ready for input, fills a phone screen, and fits into a resizable desktop window. Calculations run locally, with no account, tracking, or third-party scripts.

## Try it

- **Calculate** · Type `sqrt(3^2+4^2)` and press Enter. Choose **Exact** under **FLOAT** to see answers such as √2/2 and π/4. Fractions, powers, roots and integrals are drawn as you would write them; type `/` or tap **2nd** then **Y=** for a stacked fraction. Use **2nd** for alternate keys or **math** for statistics, probability, and numerical calculus.
- **Graph** · Tap **graph** and enter `sin(x)` in radians. Select **Y₁** to add up to three more curves or switch to polar and parametric graphs. Drag to pan, pinch to zoom, and tap to trace. Letters such as `a*sin(b*x)` get sliders you can animate, and **2nd** then **trace** shades an integral.
- **Table** · Tap **2nd** then **graph** to compare the same functions at a starting value and interval you choose.

The palette offers six themes. Summa saves your theme, angle unit, number format, and up to 100 completed calculations in this browser. [History](docs/guide.md#saved-history) expires after 30 days per entry. You can clear it at any time.

## Run locally

From the repository root, use Python 3 to serve the static files.

```sh
python3 -m http.server 3000 --bind 127.0.0.1 --directory public
```

Open [localhost:3000](http://127.0.0.1:3000/). On Windows, use `py -3` in place of `python3`. Any HTTP server that supports JavaScript modules also works.

## Test

Run `npm test` with Node.js 20 or later. The math tests use the built-in Node test runner and require no package installation. See [Contributing](CONTRIBUTING.md#tests) for the Chromium suite and [the guide](docs/guide.md#numerical-scope) for numerical limits.

## License

[MIT](LICENSE) © 2026 Summa contributors

The bundled [Outfit typeface](public/fonts/OFL.txt) is distributed under the SIL Open Font License 1.1.
