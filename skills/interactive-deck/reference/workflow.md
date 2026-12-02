# Workflow details

## Project layout

```
<project>/
  resources/            papers as PDF + markdown (fetch-paper skill)
  resources/notes/      one <slug>-facts.md per source
  templates/            a slide template to match, if the user supplied one
  deck/                 scripts/new-deck.sh output
```

## Fact sheets

Write one file per source. Each entry is a claim, a verbatim quote, and a location (section, table, figure or page). Example:

```
- Linear probe 73.2% (ResNet-50). "73.2%" - Table 1, p. 6
- Variance term "prevents norm collapse" - Sec. 4 (phrase breaks across lines in the PDF)
```

- Copy numbers from tables, never from abstracts or memory.
- Record what the paper does not show as well. A slide must not imply an ablation that doesn't exist.
- Keep an "ours" section for numbers the deck computes itself, such as simulation outcomes. Each one names the test in `tests/` that backs it.
- When the deck states something the paper doesn't say outright, mark it as yours on the slide ("Standard EMA form · the paper states the schedule, not the equation").
- Code claims cite the official repo and file, read from a `/tmp` clone.

## Figures

- Prefer the paper's own figure files from arXiv HTML. A `curl` of `https://arxiv.org/html/<id>vN/<path>` works, with the path taken from the HTML `<img src>`.
- Otherwise rasterise the page with `pdftoppm -r 200 -f P -l P` and crop.
- Name files `<paper>-fig<N><panel>-<topic>.<ext>` in `deck/figures/`.
- Captions say which panel, in the paper's words, and must match the figure. A wrong-panel caption is an easy error to make: open the image and check.

## Searching PDFs for a quote

`pdftotext -layout` breaks phrases across lines and hyphenates words. Normalise the text before you conclude a phrase is absent:

```bash
pdftotext resources/paper.pdf - | tr '\n' ' ' | tr -s ' ' | rg -o '.{80}norm collapse.{80}'
```

If that still misses, rasterise the page and read it.

## Template renders for the design review

If the deck must match a slide template, the reviewer needs PNGs of it. Render them with `soffice --headless --convert-to pdf` and then `pdftoppm -r 60 -png`. If `soffice` is missing, ask the user for a PDF export. Keep the renders in scratch, not in the project.

## Cropping a figure from a PDF page

```bash
pdftoppm -r 200 -f 2 -l 2 -png resources/paper.pdf /tmp/page   # whole page, to find the box
pdftoppm -r 200 -f 2 -l 2 -x 180 -y 140 -W 1300 -H 520 -png resources/paper.pdf deck/figures/paper-fig1
```

`-x`, `-y`, `-W` and `-H` are in pixels at the given `-r`. Read the whole-page render first to choose them.

## Reviews

Spawn three fresh-context reviewers in one message, so they run in parallel. Give each one paths, not your conclusions. Each returns findings as `slide · claim on slide · problem · evidence (quote + location)`.

**Accuracy.** "Check every factual statement in `deck/index.html` (slides, notes and figure captions) against the PDFs in `resources/`. For each error or imprecision, give the slide text, the paper's exact quote and its location. Flag figure captions that don't match the figure file. Don't flag style."

**Clarity.** "You are <audience description>. Read `deck/index.html` slide by slide, using the screenshots in <dir>. Where would you get lost? Which terms are used before they are defined? What does each interactive panel want you to watch? Is it clear what each slide's heading claims? Rank the findings by how much they would lose the audience."

**Design.** "Compare the screenshots in <dir> with <the template renders in <dir>, and the theme's rules file, if any>. Check:
- grid alignment (the kit's grid in `css/deck.css`: text at x = 25, 550 and 1075; column rules at 537 and 1062);
- the type scale;
- coloured text;
- canvas text size and contrast;
- legend placement and caption case;
- the header strip.
Give coordinates."

Then verify each finding yourself before you edit. Reviewers are wrong sometimes. Re-run `shoot.sh` after the edits.

## Lessons that cost a review cycle

- Coloured series text and 9-10px canvas labels fail on a projector.
- Right-hand columns drifted off x = 550 after edits. Check them after every layout change.
- Terms like "linear probe", "world model" and "stop-gradient" were used before they were defined. Define them on the slide.
- One shared-frame slide pays off: say what every method has in common, so later slides only have to say how each differs.
- A slide claim was false at the default slider value. Check claims numerically at the defaults.
- Toy stand-ins (a "pull" force standing in for the real loss) must be labelled as toys on the slide.
- An approximate on-screen metric that differs from the paper's needs a note saying so.
- Overlays (notes, figures) need their own screenshots: `--overlay notes` and `--overlay fig`.
