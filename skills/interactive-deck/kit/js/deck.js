// Deck engine: stage scaling, navigation, header strip, study-notes drawer, paper-figure
// overlay and the PDF side panel. Slides are <section class="slide"> elements in index.html;
// per-slide metadata lives in data-* attributes so the markup stays the single source.
// Simulations register window.SlideHooks[slideId] = { enter(), leave(), resize() }.

(function () {
  "use strict";

  const STAGE_W = 1600;
  const STAGE_H = 900;

  const stage = document.getElementById("stage");
  // A theme (js/theme.js) may supply { label, logo: { onLight, onDark, alt }, coverLogo: { src, alt } }.
  const THEME = window.DeckTheme || {};
  // Label shown in every header strip and on the cover; <div id="stage" data-label="..."> overrides the theme.
  const LABEL = stage.dataset.label !== undefined ? stage.dataset.label : (THEME.label || "");
  const slides = Array.from(document.querySelectorAll(".slide"));
  const progress = document.getElementById("progress");
  const pdfPanel = document.getElementById("pdfpanel");
  const pdfFrame = pdfPanel.querySelector("iframe");
  const pdfTitle = pdfPanel.querySelector(".title");
  const pdfArxiv = pdfPanel.querySelector(".arxiv");
  const pdfNewTab = pdfPanel.querySelector(".newtab");
  const help = document.getElementById("help");

  let current = 0;
  let scale = 1;

  // Slides register a hook object { enter(), leave(), resize() } by id; slides.js fills this.
  window.SlideHooks = window.SlideHooks || {};

  function fit() {
    scale = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
    stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
    window.StageScale = scale;
    const hook = window.SlideHooks[slides[current].id];
    if (hook && hook.resize) hook.resize();
  }

  function buildHeaders() {
    slides.forEach((s, i) => {
      if (s.dataset.noheader !== undefined) return;
      const hdr = document.createElement("div");
      hdr.className = "hdr";
      const onDark = s.classList.contains("dark") || s.classList.contains("black");
      const logo = THEME.logo ? (onDark ? THEME.logo.onDark : THEME.logo.onLight) : null;
      hdr.innerHTML =
        (logo ? `<img class="sym" src="${logo}" alt="${THEME.logo.alt || ""}">` : "") +
        `<div class="label">${LABEL}</div>` +
        `<div class="chapter">${s.dataset.chapter || ""}</div>` +
        `<div class="pg">${i + 1}</div>`;
      s.prepend(hdr);
    });
  }

  function closeOverlays(slide) {
    slide.querySelectorAll(".notes.open, .paperfig.open").forEach((el) => el.classList.remove("open"));
    slide.querySelectorAll(".btn[data-toggle].on").forEach((b) => b.classList.remove("on"));
    closePdf();
  }

  function go(n) {
    n = Math.max(0, Math.min(slides.length - 1, n));
    if (n === current && slides[n].classList.contains("active")) return;
    const prev = slides[current];
    const prevHook = window.SlideHooks[prev.id];
    if (prevHook && prevHook.leave) prevHook.leave();
    closeOverlays(prev);
    prev.classList.remove("active");
    current = n;
    const next = slides[current];
    next.classList.add("active");
    progress.style.width = `${((current + 1) / slides.length) * 100}%`;
    history.replaceState(null, "", `${location.pathname}${location.search}#${current + 1}`);
    const hook = window.SlideHooks[next.id];
    if (!hook) return;
    // enter() runs a frame later; skip it if the user has already moved on. resize() first, because
    // canvases are created before the stage scale is known and fit() only resizes the current slide.
    requestAnimationFrame(() => {
      if (slides[current] !== next) return;
      if (hook.resize) hook.resize();
      if (hook.enter) hook.enter();
    });
  }

  // ---------- PDF panel ----------
  // `src` is any element carrying data-pdf, data-pdf-page, data-pdf-title and data-arxiv.
  function openPdf(src) {
    const pdf = src.dataset.pdf;
    const page = src.dataset.pdfPage || "1";
    pdfFrame.src = `${pdf}#page=${page}&view=FitH`;
    pdfTitle.textContent = src.dataset.pdfTitle || "";
    pdfArxiv.href = `https://arxiv.org/abs/${src.dataset.arxiv}`;
    pdfNewTab.href = `${pdf}#page=${page}`;
    pdfPanel.classList.add("open");
  }
  function closePdf() {
    pdfPanel.classList.remove("open");
  }

  const OVERLAY_SELECTOR = { notes: ".notes", fig: ".paperfig" };
  function toggle(slide, kind) {
    if (kind === "pdf") {
      if (pdfPanel.classList.contains("open")) closePdf();
      else if (slide.dataset.pdf) openPdf(slide);
      return;
    }
    if (!OVERLAY_SELECTOR[kind]) return;
    const el = slide.querySelector(OVERLAY_SELECTOR[kind]);
    if (!el) return;
    const open = !el.classList.contains("open");
    el.classList.toggle("open", open);
    slide.querySelectorAll(`.btn[data-toggle="${kind}"]`).forEach((b) => b.classList.toggle("on", open));
  }

  // ---------- paper figure tabs ----------
  function initPaperFigs() {
    document.querySelectorAll(".paperfig").forEach((pf) => {
      const tabs = pf.querySelectorAll("[data-fig]");
      const img = pf.querySelector("img");
      const cap = pf.querySelector(".figtext");
      function show(btn) {
        tabs.forEach((t) => t.classList.toggle("on", t === btn));
        img.style.display = "";
        pf.querySelectorAll(".missing").forEach((m) => m.remove());
        img.src = btn.dataset.fig;
        img.alt = btn.dataset.caption || "";
        cap.innerHTML = btn.dataset.caption || "";
        renderMath(cap);
      }
      tabs.forEach((t) => t.addEventListener("click", () => show(t)));
      img.addEventListener("error", () => {
        img.style.display = "none";
        pf.querySelector(".imgwrap").insertAdjacentHTML("beforeend",
          `<div class="missing">Figure file not found: ${img.getAttribute("src")}</div>`);
      });
      if (tabs.length) show(tabs[0]);
    });
  }

  // ---------- events ----------
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-toggle]");
    if (t) { toggle(t.closest(".slide"), t.dataset.toggle); return; }
    const direct = e.target.closest("[data-open-pdf]");
    if (direct) { openPdf(direct); return; }
    if (e.target.closest("#pdfpanel .close")) closePdf();
    if (e.target.closest(".notes .close")) {
      const slide = e.target.closest(".slide");
      toggle(slide, "notes");
    }
    if (e.target.closest("[data-go]")) go(parseInt(e.target.closest("[data-go]").dataset.go, 10) - 1);
  });

  // Keys a presentation clicker sends; they still work while a slider has focus.
  const CLICKER_KEYS = ["PageUp", "PageDown", "Escape"];
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.matches("textarea, input:not([type=range])")) return;
    if (e.target.matches("input[type=range]") && !CLICKER_KEYS.includes(e.key)) return;
    const slide = slides[current];
    switch (e.key) {
      case "ArrowRight": case "PageDown": case " ": e.preventDefault(); go(current + 1); break;
      case "ArrowLeft": case "PageUp": e.preventDefault(); go(current - 1); break;
      case "Home": go(0); break;
      case "End": go(slides.length - 1); break;
      case "n": case "N": toggle(slide, "notes"); break;
      case "p": case "P": toggle(slide, "pdf"); break;
      case "f": case "F": toggle(slide, "fig"); break;
      case "?": help.classList.toggle("open"); break;
      case "Escape": closeOverlays(slide); help.classList.remove("open"); break;
      default: break;
    }
  });

  window.addEventListener("resize", fit);
  window.addEventListener("hashchange", openFromHash);

  // Cover: fill the label slot and add the theme's cover logo, if any.
  function buildCover() {
    const cover = document.getElementById("cover");
    if (!cover) return;
    const slot = cover.querySelector(".cover-label");
    if (slot) slot.textContent = LABEL ? `| ${LABEL}` : "";
    if (THEME.coverLogo) {
      cover.insertAdjacentHTML("beforeend", `<img class="cover-logo" src="${THEME.coverLogo.src}" alt="${THEME.coverLogo.alt || ""}">`);
    }
  }

  function renderMath(el) {
    if (!window.renderMathInElement) return;
    window.renderMathInElement(el, {
      delimiters: [
        { left: "$$", right: "$$", display: true },
        { left: "\\(", right: "\\)", display: false },
      ],
      throwOnError: false,
    });
  }

  // Deep links: "#6" opens slide 6; "#6/notes", "#6/fig" or "#6/pdf" also opens that overlay.
  function openFromHash() {
    const [slidePart, overlay] = (location.hash || "#1").slice(1).split("/");
    const n = parseInt(slidePart, 10) - 1;
    go(Number.isFinite(n) ? n : 0);
    if (overlay) toggle(slides[current], overlay);
  }

  // ---------- boot ----------
  buildHeaders();
  buildCover();
  initPaperFigs();
  renderMath(document.body);
  fit();
  slides[0].classList.add("active");
  current = 0;
  openFromHash();
  // go() skips the slide that is already current, so a start on slide 1 enters it here.
  const hook0 = window.SlideHooks[slides[0].id];
  if (current === 0 && hook0 && hook0.enter) hook0.enter();
  // Canvases first draw in fallback fonts when a theme loads web fonts; redraw once they arrive.
  if (document.fonts) document.fonts.ready.then(fit);
})();
