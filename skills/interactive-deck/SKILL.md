---
name: interactive-deck
description: Use when building a presentation, talk, slide deck or explainer as an interactive HTML page - live simulations, equations, paper figures, PDF pop-outs, study notes - especially teaching a research topic from papers to an audience new to it.
---

# interactive-deck

## Overview

A kit and a workflow for academic-grade interactive HTML decks. The kit (`kit/`) is a working 9-slide deck: the engine, a neutral theme, canvas helpers, and one real simulation whose slide claims are covered by tests. Copy it, then replace the content. Quality comes from the workflow: sourced facts, real computation, tested claims, screenshot QA, independent reviews.

A brand theme is a directory that mirrors the kit (`css/theme.css`, `js/theme.js`, `assets/`) and is laid over it at scaffold time. If a brand skill supplies one, load that skill too and follow its rules.

## Rules

- **Facts:** every number, quote and equation from a source traces to a fact sheet line with a section or page reference. Numbers the deck computes itself go in the fact sheet's "ours" section, each backed by a test.
- **Simulations:** compute for real. Pure kernels go in `js/model.js`, and every analytic gradient gets a finite-difference test. The slide's settings live in `DEFAULTS` in `model.js`, so the tests check what the audience sees.
- **Claims under interaction:** every claim on an interactive slide gets a test in `tests/`. Test it at the default settings and across the interactions the slide invites, such as "drag to 0, then back". Wrong claims hide in the second case.
- **Toys are labelled:** say on the slide what is real and what is illustrative.
- **Screenshots:** use `scripts/shoot.sh`. For a running simulation, use `--js`. Never hand-roll Chrome commands or `bash -c` scripts that `rm` files, because they trigger permission prompts.
- **Style:** no em dashes anywhere. Use "-".

## Workflow

1. **Scope.** Ask one question at a time. Ask about the audience, what they should leave knowing, the sources, the presenter name, the date, the venue, and any label the theme needs. If you cannot ask, pick defaults and list them in your report.
2. **Sources.** Put papers in `resources/` (the fetch-paper skill makes the markdown). Write one fact sheet per source in `resources/notes/`. See `reference/workflow.md`.
3. **Plan.** Show the user a slide-by-slide outline before building: the claim per slide, the interactive element, and the figures.
4. **Scaffold.** Run `scripts/new-deck.sh <project>/deck [--theme <theme-dir>]`. Then edit `index.html`, `js/model.js`, `js/slides.js`, `tests/` and `css/slides.css`.
5. **Build** with the components in `reference/components.md`.
6. **QA.** Run each of these and read the output:
   - `scripts/shoot.sh deck <scratch>/shots`, then again with `--overlay notes`, `--overlay fig`, and `--js` to capture running states. Read every screenshot.
   - `node deck/tests/test_model.js`.
   - `rg '\x{2014}' deck --glob '!assets/**'` (finds em dashes).
7. **Review.** Spawn three fresh reviewers in parallel: accuracy, clarity and design. The briefs are in `reference/workflow.md`. Verify each finding against the source before you edit.
8. **Report.** Use claim-verification. List what the user must check in a real browser (the PDF panel, slider dragging) and the defaults they haven't confirmed.

## Quick reference

| Need | Where |
|---|---|
| Slide markup, overlays, sim hook contract, canvas helpers, theme hooks | `reference/components.md` |
| Fact sheets, figures, PDF quote search, review briefs, lessons | `reference/workflow.md` |
| Present | open `deck/index.html`, or run `python3 -m http.server` in the project root so `../resources/*.pdf` loads |
| Keys | ← → · F figures · P PDF · N notes · ? help · Esc · deep links `#6`, `#6/notes`, `#6/fig`, `#6/pdf` |

## Common mistakes

| Mistake | Fix |
|---|---|
| A slide claim is true only at some settings | Test it at the defaults and after the interactions the slide invites |
| Coloured text for series names | Ink text, with a colour swatch beside it (`DeckCanvas.legend`, or the `.key` class in HTML) |
| Canvas labels under 11px, or grey on grey | `label()` enforces `MIN_LABEL_PX`. Use `C.darkGrey` or ink. |
| The plot has no empty corner for a legend | Put an HTML `.key` row above or beside the canvas |
| Maths in a canvas caption gets uppercased | Pass `keepCase: true` and write the words in uppercase yourself |
| A heading wraps into the content | Keep it to about 55 characters, one line at 56px |
| A term is defined only in the notes | Define it on the slide. The notes are for depth. |
| A reviewer says a quote is absent | PDF text breaks phrases across lines. Search with whitespace normalised, or read the page. |
| A long notes drawer is only half checked | Screenshots show the top of the drawer. Read the rest of the text in the HTML. |
| Copy overflows into the footer | Shorten the copy. Don't shrink type below the scale. |
