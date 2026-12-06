// Feder – script for the live preview and for exports (Mermaid diagrams)
// FEDER (set by feder.py before this file): { mermaid: "file:///…/mermaid.min.js", font: "…", i18n: {…} }
"use strict";

var feder_mm = { loading: null, cache: new Map(), gen: 0, seq: 0, dark: false, last: null, prev: [] };

// ---------------------------------------------------------------- Live preview

function feder_set(h) {
  feder_mm.last = h;
  var main = document.getElementById("content");
  main.innerHTML = h;
  var blocks = feder_mm_collect(main);
  var gen = ++feder_mm.gen;
  if (!blocks.length) { feder_mm.prev = []; return; }
  // Already drawn diagrams appear at once, new ones show the last picture faded until they are ready.
  var todo = [], before = feder_mm.prev;
  blocks.forEach(function (b, i) {
    var svg = feder_mm.cache.get(feder_mm_key(b.src, feder_mm.dark, false));
    if (svg) { b.el.innerHTML = svg; b.done = true; }
    else if (feder_mm.prev[i]) { b.el.innerHTML = feder_mm.prev[i]; b.el.classList.add("stale"); }
    else { b.el.innerHTML = '<p class="feder-mermaid-wait"></p>'; b.el.firstChild.textContent = FEDER.i18n.drawing; }
    if (!b.done) todo.push(b);
  });
  feder_mm.prev = blocks.map(function (b, i) { return b.done ? b.el.innerHTML : (before[i] || null); });
  if (todo.length) feder_mm_fill(blocks, gen);
}

async function feder_mm_fill(blocks, gen) {
  try {
    await feder_mm_load();
  } catch (e) {
    blocks.forEach(function (b) { if (!b.done) feder_mm_error(b.el, e, null); });
    return;
  }
  for (var i = 0; i < blocks.length; i++) {
    var b = blocks[i];
    if (gen !== feder_mm.gen) return;           // the text changed meanwhile, a newer round takes over
    if (b.done) continue;
    try {
      var svg = await feder_mm_svg(b.src, feder_mm.dark, false);
      if (gen !== feder_mm.gen) return;
      b.el.classList.remove("stale");
      b.el.innerHTML = svg;
      feder_mm.prev[i] = svg;
    } catch (e) {
      if (gen !== feder_mm.gen) return;
      feder_mm_error(b.el, e, feder_mm.prev[i]);
    }
  }
}

function feder_theme(dark) {
  document.documentElement.className = dark ? "dark" : "";
  if (feder_mm.dark === dark) return;
  feder_mm.dark = dark;
  feder_mm.prev = [];
  if (feder_mm.last !== null && document.querySelector(".feder-mermaid")) feder_set(feder_mm.last);
}

function feder_scroll(f) {
  var max = document.documentElement.scrollHeight - window.innerHeight;
  window.scrollTo(0, Math.max(0, max * f));
}

// ---------------------------------------------------------------- Mermaid

function feder_mm_load() {
  if (window.mermaid) return Promise.resolve();
  if (!feder_mm.loading) {
    feder_mm.loading = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = FEDER.mermaid;
      s.onload = function () { window.mermaid ? resolve() : reject(new Error(FEDER.i18n.missing)); };
      s.onerror = function () { feder_mm.loading = null; reject(new Error(FEDER.i18n.missing)); };
      document.head.appendChild(s);
    });
  }
  return feder_mm.loading;
}

// Turns pandoc's <pre class="mermaid"><code> and python-markdown's <code class="language-mermaid">
// into empty <div class="feder-mermaid"> placeholders and returns them with their source text.
function feder_mm_collect(root) {
  var seen = new Set(), out = [];
  root.querySelectorAll("pre.mermaid, pre > code.mermaid, pre > code.language-mermaid").forEach(function (n) {
    var pre = n.tagName === "PRE" ? n : n.parentNode;
    if (seen.has(pre)) return;
    seen.add(pre);
    var div = document.createElement("div");
    div.className = "feder-mermaid";
    var src = pre.textContent;
    pre.replaceWith(div);
    out.push({ el: div, src: src, pre: pre, done: false });
  });
  return out;
}

function feder_mm_key(src, dark, raster) {
  return (dark ? "d" : "l") + (raster ? "r" : "h") + "\n" + src;
}

function feder_mm_config(dark, raster) {
  // raster: plain SVG text instead of HTML labels, so the picture can be turned into a PNG
  return {
    startOnLoad: false, securityLevel: "strict", theme: dark ? "dark" : "default",
    fontFamily: FEDER.font, htmlLabels: !raster, flowchart: { htmlLabels: !raster },
    suppressErrorRendering: true, themeVariables: dark ? FEDER_THEME.dark : FEDER_THEME.light
  };
}

// Pie colors from the GNOME palette (Mermaid's own are pastel in light and almost black in dark mode)
var FEDER_THEME = {
  light: {
    pie1: "#62a0ea", pie2: "#ffa348", pie3: "#57e389", pie4: "#c061cb", pie5: "#f8e45c", pie6: "#f66151",
    pie7: "#cdab8f", pie8: "#9a9996", pie9: "#99c1f1", pie10: "#ffbe6f", pie11: "#8ff0a4", pie12: "#dc8add",
    pieStrokeColor: "#ffffff", pieOuterStrokeColor: "#deddda", pieSectionTextColor: "#1e1e1e",
    pieTitleTextColor: "#1e1e1e", pieLegendTextColor: "#1e1e1e", pieOpacity: "1"
  },
  dark: {
    pie1: "#3584e4", pie2: "#e66100", pie3: "#2ec27e", pie4: "#9141ac", pie5: "#e5a50a", pie6: "#e01b24",
    pie7: "#986a44", pie8: "#5e5c64", pie9: "#62a0ea", pie10: "#ffa348", pie11: "#57e389", pie12: "#c061cb",
    pieStrokeColor: "#1d1d20", pieOuterStrokeColor: "#5e5c64", pieSectionTextColor: "#ffffff",
    pieTitleTextColor: "#f0f0f0", pieLegendTextColor: "#f0f0f0", pieOpacity: "1",
    edgeLabelBackground: "#2a2a2e"
  }
};

async function feder_mm_svg(src, dark, raster) {
  var key = feder_mm_key(src, dark, raster);
  var hit = feder_mm.cache.get(key);
  if (hit) return hit;
  mermaid.initialize(feder_mm_config(dark, raster));
  var id = "feder-mm-" + (++feder_mm.seq);
  try {
    await mermaid.parse(src);
    var result = await mermaid.render(id, src);
    var svg = result.svg;
    feder_mm.cache.set(key, svg);
    if (feder_mm.cache.size > 80) feder_mm.cache.delete(feder_mm.cache.keys().next().value);
    return svg;
  } finally {
    // Mermaid may leave helper elements behind after an error
    ["d" + id, id, "i" + id].forEach(function (x) {
      var e = document.getElementById(x);
      if (e && !e.closest("#content")) e.remove();
    });
  }
}

function feder_mm_error(el, err, previous) {
  el.classList.remove("stale");
  el.innerHTML = "";
  if (previous) {
    var old = document.createElement("div");
    old.className = "feder-mermaid-old";
    old.innerHTML = previous;
    el.appendChild(old);
  }
  var box = document.createElement("div");
  box.className = "feder-mermaid-error";
  var title = document.createElement("strong");
  title.textContent = FEDER.i18n.error;
  var msg = document.createElement("pre");
  msg.textContent = feder_mm_message(err);
  box.appendChild(title);
  box.appendChild(msg);
  el.appendChild(box);
}

function feder_mm_message(err) {
  var text = (err && (err.message || err.str)) ? (err.message || err.str) : String(err);
  return text.split("\n").slice(0, 6).join("\n");
}

// ---------------------------------------------------------------- Exports

// HTML and PDF: diagrams become inline SVG in the light theme. Failed diagrams stay code blocks.
async function feder_export_html(h) {
  var main = document.getElementById("content");
  main.innerHTML = h;
  var blocks = feder_mm_collect(main), failed = 0, loaded = true;
  if (blocks.length) {
    try { await feder_mm_load(); } catch (e) { loaded = false; }
  }
  for (var i = 0; i < blocks.length; i++) {
    var b = blocks[i];
    try {
      if (!loaded) throw new Error("no mermaid");
      b.el.innerHTML = await feder_mm_svg(b.src, false, false);
    } catch (e) {
      failed++;
      b.el.replaceWith(b.pre);
    }
  }
  return JSON.stringify({ html: main.innerHTML, failed: failed, count: blocks.length });
}

// Word and ODT: every diagram becomes a PNG (data URL) plus its size in CSS pixels.
async function feder_export_png(sources) {
  var out = [];
  try { await feder_mm_load(); } catch (e) {
    return JSON.stringify(sources.map(function () { return { error: feder_mm_message(e) }; }));
  }
  for (var i = 0; i < sources.length; i++) {
    try {
      var svg = await feder_mm_svg(sources[i], false, true);
      out.push(await feder_svg_png(svg));
    } catch (e) {
      out.push({ error: feder_mm_message(e) });
    }
  }
  return JSON.stringify(out);
}

function feder_svg_png(svgText) {
  return new Promise(function (resolve, reject) {
    var holder = document.createElement("div");
    holder.style.cssText = "position:absolute;left:-10000px;top:0;";
    holder.innerHTML = svgText;
    document.body.appendChild(holder);
    var svg = holder.querySelector("svg");
    var vb = (svg.getAttribute("viewBox") || "").split(/[\s,]+/).map(Number);
    var w = vb.length === 4 && vb[2] > 0 ? vb[2] : svg.getBoundingClientRect().width;
    var h = vb.length === 4 && vb[3] > 0 ? vb[3] : svg.getBoundingClientRect().height;
    svg.setAttribute("width", w);
    svg.setAttribute("height", h);
    svg.style.maxWidth = "none";
    svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    var xml = new XMLSerializer().serializeToString(svg);
    holder.remove();
    var scale = Math.max(1, Math.min(3, 4000 / Math.max(w, h)));
    var img = new Image();
    img.onload = function () {
      var canvas = document.createElement("canvas");
      canvas.width = Math.ceil(w * scale);
      canvas.height = Math.ceil(h * scale);
      var ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      try {
        resolve({ png: canvas.toDataURL("image/png"), width: w, height: h });
      } catch (e) {
        reject(e);
      }
    };
    img.onerror = function () { reject(new Error("SVG could not be converted")); };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
  });
}
