# Components

Every component below is live in `kit/index.html`. Copy the markup from there. This file covers the contracts that the markup doesn't show.

## Slide element

```html
<section class="slide [grey|dark|black]" id="unique-id" data-chapter="02 · Mechanism"
         data-pdf="../resources/paper.pdf" data-pdf-page="3"
         data-pdf-title="Author et al. 2026 · Sec. 3 Method (p. 3)" data-arxiv="2601.00000">
```

- `id` is required on interactive slides, because simulations look up their hook by it.
- `data-noheader` omits the header strip. Only the cover uses it.
- The `data-pdf*` attributes enable the P key and the "Paper PDF" button. Paths are relative to `deck/`, and the PDFs live in `../resources/`.
- Big numbers (`.stats .stat`): a 259px column fits 3 characters at 140px. For longer numbers use 3 stats with `style="--stat-w: 345px"` on `.stats`.
- `shoot.sh` counts slides with the regex `<section class="slide[ "]`, so keep `class` as the first attribute.

## Overlays (one of each per slide, all optional)

| Overlay | Markup | Toggle |
|---|---|---|
| Study notes drawer | `<div class="notes">` with `.n-left` (derivation) and `.n-right` (`table.facts` of quotes) | N, or a `data-toggle="notes"` button |
| Paper figure | `<div class="paperfig">` with `.imgwrap img`, a `.side` holding `.figtabs` buttons (`data-fig`, `data-caption`), and `.figtext` | F, or `data-toggle="fig"` |
| PDF panel | the slide's `data-pdf*` attributes, or any element with `data-open-pdf` plus the same attributes | P, or `data-toggle="pdf"`; both do nothing on a slide without `data-pdf` |

Notes columns scroll when they're longer than the drawer. A missing figure file shows an inline "Figure file not found" message, never a broken image.

## Footer

```html
<div class="foot"><div class="cite">Source, venue, section · <a href="https://arxiv.org/abs/…">arXiv:…</a></div>
  <div class="tools"><!-- buttons for this slide's overlays --></div></div>
```

Every content slide cites its source in `.cite`.

## Equations

KaTeX auto-render runs at boot. Use `$$…$$` for display maths inside `.eq`, and `\(…\)` for inline maths. Put a `.eq-note` under each block defining its symbols.

## Diagrams

Use inline SVG with `class="diagram"`. Box, arrow and label classes are in `slides.css`: `.d-box`, `.d-accent`, `.d-solid`, `.d-loss`, `.d-arrow`, `.d-t` (sans 18), `.d-m` (mono 13) and `.d-mono` (mono 11, uppercase text). Write mono labels in uppercase in the SVG source. Subscripts are `<tspan baseline-shift="sub" font-size="12">`, never below 11.

## Interactive panel

```html
<div class="panel" style="left:550px; top:200px; width:1025px; height:620px;">
  <div class="panel-tag">Interactive · what is real here</div>
  <canvas class="plot" width="560" height="560" style="left:20px; top:44px;"></canvas>
  <div class="controls" style="…"><button class="btn accent" data-act="run">Run</button>…</div>
  <div class="slider-row" style="position:absolute; …">LABEL <input type="range" …> <span>value</span></div>
  <table class="readout" style="position:absolute; …"><tr><td>name</td><td class="r-x">-</td></tr></table>
</div>
```

The panel tag says what is real ("real gradient steps", "illustrative embeddings").

## Simulation hook contract (`js/slides.js`)

- Write one IIFE per slide. Return early if `document.getElementById(id)` is null.
- Create canvases with `DeckCanvas.makeCanvas(canvasEl)`. The `width` and `height` attributes are stage pixels.
- Animate with `DeckCanvas.loop(step)`, which has `start()`, `stop()` and `running`. `step()` may call `stop()` itself.
- Register `SlideHooks[id] = { enter, leave, resize }`:
  - `leave()` must stop every loop.
  - `resize()` calls `cv.resize()` and redraws. deck.js calls it before every `enter()`, on window resize, and once web fonts have loaded.
- The numerics live in `js/model.js` (UMD, no DOM), so `tests/` can run them under node. Every analytic gradient gets a finite-difference test. A kernel without gradients (a sampler, a counter) gets claim tests only.
- The slide's settings (start point, default slider values, step caps) live in `DEFAULTS` in `model.js`. `slides.js` initialises its controls from them, and the claim tests read them.
- Use seeded randomness so every reload looks the same. `DeckCanvas.rng(seed)` and `DeckCanvas.randn` are for drawing only: canvas.js reads CSS, so node can't load it. When the tests need the random numbers too, put the generator in `model.js`.

## Canvas helpers (`window.DeckCanvas`)

| Helper | Purpose |
|---|---|
| `C` | colours and font stacks read from the CSS tokens: `ink`, `darkGrey`, `grey`, `lightGrey`, `faint`, `panel`, `accent`, `accent2`, `contrast`, `highlight`, `mono`, `sans` |
| `view(rect, R)` | maps the data window [-R, R]² into a rect; returns `X()`, `Y()` and scale `s` |
| `drawAxes`, `drawPoints`, `drawPolyline` | thin marks |
| `label(ctx, text, x, y, {color, size, align, keepCase})` | mono uppercase caption, at least 11px |
| `legend(ctx, items, x, y, {width})` | swatch plus ink text on a backing box; `kind` is `line`, `dot` or `dash` |
| `rampColor(t)` | sequential ramp (`--ramp` token) for ordered data |
| `fmt(x, d)` | number formatting for readouts |

## HTML legend

For a legend outside the canvas, use `<span class="key"><i class="line" style="background:var(--accent)"></i>Series name</span>`. Without `.line`, the swatch is a dot.

## Running-state screenshots

```bash
scripts/shoot.sh deck shots 4 --js 'document.querySelector("#example-sim [data-act=run]").click()' --tag run
```

`--js` runs after load, and animation frames advance under Chrome's virtual time (about 5 s). To capture a sequence of interactions, chain them with `setTimeout` inside the JS. For example, set a slider's `value`, dispatch an `input` event, and click Run.

## Theme hooks

| File | Holds |
|---|---|
| `css/theme.css` | `@font-face` rules and token overrides on `:root`: `--accent`, `--accent-2`, `--accent-bg`, `--contrast`, `--highlight`, the greys, `--ramp`, `--sans` and `--mono` |
| `js/theme.js` | `window.DeckTheme = { label, logo: { onLight, onDark, alt }, coverLogo: { src, alt } }`. The header strip shows the logo and the label, and the cover shows the label and the cover logo. |
| `assets/` | fonts and logos that the two files above reference |

`<div id="stage" data-label="...">` overrides the theme's label for one deck.

## Instructions on interactive slides

The lede tells the audience what to do and what to watch: "Press Run. Watch whether…". Put the instruction where the eye starts, not in a caption under the canvas.
