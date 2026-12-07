/* danielgaskins.com v2 homepage interactions */
const header = document.querySelector("[data-header]");
const pageProgress = document.querySelector("[data-page-progress]");
const navToggle = document.querySelector(".nav__toggle");
const navLinks = [...document.querySelectorAll(".nav__links a")];
const heroRunway = document.querySelector("[data-hero-runway]");
const heroStage = document.querySelector("[data-hero-stage]");
const heroCopy = document.querySelector("[data-hero-copy]");
const monolithStage = document.querySelector("[data-monolith-stage]");
const scrubVideo = document.querySelector("[data-scrub-video]");
const monolithCanvas = document.querySelector("[data-monolith-canvas]");
const scrubFill = document.querySelector("[data-scrub-fill]");
const scrollHint = document.querySelector("[data-scroll-hint]");
const labStage = document.querySelector("[data-lab-stage]");
const labInsight = document.querySelector("[data-lab-insight]");
const stageButtons = [...document.querySelectorAll("[data-stage]")];
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const saveData = Boolean(navigator.connection?.saveData);

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/* ---------- Header, menu, page progress ---------- */
const updateHeader = () => {
  header?.classList.toggle("is-scrolled", window.scrollY > 24);
  if (pageProgress) {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    pageProgress.style.transform = `scaleX(${clamp(window.scrollY / max, 0, 1).toFixed(4)})`;
  }
};
const setMenu = (open) => {
  header?.classList.toggle("is-open", open);
  navToggle?.setAttribute("aria-expanded", String(open));
  navToggle?.setAttribute("aria-label", open ? "Close menu" : "Open menu");
};
navToggle?.addEventListener("click", () => setMenu(navToggle.getAttribute("aria-expanded") !== "true"));
navLinks.forEach((a) => a.addEventListener("click", () => setMenu(false)));
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && header?.classList.contains("is-open")) {
    setMenu(false);
    navToggle?.focus();
  }
});
window.addEventListener("resize", () => {
  if (window.innerWidth > 960) setMenu(false);
  updateHeader();
});
window.addEventListener("scroll", updateHeader, { passive: true });
updateHeader();

document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = String(new Date().getFullYear())));

/* Active section highlight in nav */
if ("IntersectionObserver" in window) {
  const sections = ["work", "research", "method", "notes", "about"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  const navObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((a) => a.classList.toggle("is-current", a.dataset.nav === entry.target.id));
      });
    },
    { rootMargin: "-45% 0px -50% 0px" },
  );
  sections.forEach((s) => navObserver.observe(s));
}

/* ---------- WebGL white-studio alpha keyer ---------- */
const createWhiteKeyRenderer = (canvas) => {
  if (!canvas) return null;
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!gl) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    canvas.style.mixBlendMode = "multiply";
    return (src, w, h) => {
      if (!src || !w || !h) return false;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(src, 0, 0, w, h);
      return true;
    };
  }
  const vs = `attribute vec2 a_pos;varying vec2 v_uv;void main(){v_uv=a_pos*0.5+0.5;v_uv.y=1.0-v_uv.y;gl_Position=vec4(a_pos,0.0,1.0);}`;
  const fs = `precision mediump float;varying vec2 v_uv;uniform sampler2D u_tex;void main(){vec4 c=texture2D(u_tex,v_uv);float mn=min(min(c.r,c.g),c.b);float mx=max(max(c.r,c.g),c.b);float a=clamp((0.975-mn)/0.11+(mx-mn)*9.0,0.0,1.0);gl_FragColor=vec4(c.rgb*a,a);}`;
  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const v = compile(gl.VERTEX_SHADER, vs);
  const f = compile(gl.FRAGMENT_SHADER, fs);
  if (!v || !f) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, v);
  gl.attachShader(prog, f);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "a_pos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return (src, w, h) => {
    if (!src || !w || !h) return false;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  };
};

/* ---------- Stage + insight sync ---------- */
let activeStage = -1;
const selectStage = (index) => {
  if (index === activeStage) return;
  const button = stageButtons[index];
  if (!button) return;
  activeStage = index;
  stageButtons.forEach((b, i) => {
    b.classList.toggle("is-active", i === index);
    b.setAttribute("aria-pressed", String(i === index));
  });
  if (labStage) labStage.textContent = button.dataset.kicker;
  if (labInsight) {
    labInsight.classList.remove("is-changing");
    void labInsight.offsetWidth;
    labInsight.textContent = button.dataset.insight;
    labInsight.classList.add("is-changing");
  }
};
const stageForProgress = (p) => (p < 0.34 ? 0 : p < 0.58 ? 1 : p < 0.82 ? 2 : 3);

/* ---------- Two-tier scroll sculpture engine ----------
 * Tier 0: pre-keyed alpha WebP poster paints immediately (LCP).
 * Tier 1: after load/idle or first intent, stream the smallest supported
 * codec and harvest ImageBitmaps for O(1) bidirectional scrubbing.
 */
if (scrubVideo && monolithStage && heroStage) {
  let duration = 4.8;
  let target = 0;
  let rendered = 0;
  let rafId = null;
  let streamStarted = false;
  let canvasActive = false;
  let userInteracted = false;
  let draw = null;
  let drawInit = false;
  const frameCount = window.innerWidth <= 960 ? 64 : 84;
  const frames = new Array(frameCount).fill(null);

  const getDraw = () => {
    if (!drawInit) {
      drawInit = true;
      draw = createWhiteKeyRenderer(monolithCanvas);
    }
    return draw;
  };
  const activate = () => {
    if (!canvasActive) {
      canvasActive = true;
      monolithStage.classList.add("is-canvas-active");
    }
  };

  const renderAt = (p) => {
    const c = clamp(p, 0, 1);
    if (c <= 0.002 && !canvasActive) return;
    const render = getDraw();
    const bmp = frames[Math.round(c * (frameCount - 1))];
    if (bmp && render?.(bmp, bmp.width, bmp.height)) {
      activate();
      return;
    }
    if (!streamStarted) startStream();
    if (scrubVideo.readyState >= 2 && !scrubVideo.seeking) {
      const t = clamp(c * duration, 0, Math.max(0, duration - 0.02));
      if (Math.abs(scrubVideo.currentTime - t) > 0.01) scrubVideo.currentTime = t;
      else if (render?.(scrubVideo, scrubVideo.videoWidth, scrubVideo.videoHeight)) activate();
    }
  };

  const updateUi = (p) => {
    const c = clamp(p, 0, 1);
    const copy = 1 - smooth(0.04, 0.17, c);
    const insight = smooth(0.15, 0.27, c);
    heroStage.style.setProperty("--p", c.toFixed(4));
    heroStage.style.setProperty("--copy", copy.toFixed(3));
    heroStage.style.setProperty("--insight", insight.toFixed(3));
    if (heroCopy) heroCopy.dataset.hidden = copy < 0.05 ? "true" : "false";
    if (scrubFill) scrubFill.style.transform = `scaleX(${c.toFixed(4)})`;
    if (scrollHint) {
      scrollHint.textContent = `Scroll to open the system · ${String(Math.round(c * 100)).padStart(2, "0")}%`;
    }
    selectStage(stageForProgress(c));
  };

  const runwayProgress = () => {
    if (!heroRunway) return 0;
    const scrollable = heroRunway.offsetHeight - window.innerHeight;
    if (scrollable <= 20) return 0;
    return clamp(-heroRunway.getBoundingClientRect().top / scrollable, 0, 1);
  };

  const pickStream = () => {
    const mobile = window.innerWidth <= 960;
    const av1 =
      scrubVideo.canPlayType('video/webm; codecs="av01.0.05M.08"') === "probably" ||
      scrubVideo.canPlayType('video/webm; codecs="av01.0.04M.08"') === "probably";
    const d = monolithStage.dataset;
    if (av1) return mobile ? d.av1Mobile : d.av1Desktop;
    return mobile ? d.h264Mobile : d.h264Desktop;
  };

  const harvest = (url) => {
    if (typeof window.createImageBitmap !== "function") return;
    const dec = document.createElement("video");
    dec.muted = true;
    dec.playsInline = true;
    dec.preload = "auto";
    dec.src = url;
    dec.addEventListener(
      "loadeddata",
      () => {
        const dur = Number.isFinite(dec.duration) && dec.duration > 0 ? dec.duration : 4.8;
        let i = 0;
        const next = () => {
          if (i >= frameCount) {
            dec.removeAttribute("src");
            dec.load();
            return;
          }
          dec.currentTime = clamp((i / (frameCount - 1)) * dur, 0, Math.max(0, dur - 0.02));
        };
        dec.addEventListener("seeked", () => {
          const idx = i;
          window
            .createImageBitmap(dec)
            .then((bmp) => {
              frames[idx] = bmp;
              if (idx === Math.round(rendered * (frameCount - 1)) && rendered > 0.002) renderAt(rendered);
              i += 1;
              window.setTimeout(() => {
                if ("requestIdleCallback" in window && !userInteracted) window.requestIdleCallback(next, { timeout: 250 });
                else next();
              }, userInteracted ? 4 : 28);
            })
            .catch(() => {});
        });
        next();
      },
      { once: true },
    );
  };

  function startStream() {
    if (streamStarted || prefersReducedMotion || saveData) return;
    streamStarted = true;
    const url = pickStream();
    if (!url) return;
    scrubVideo.preload = "auto";
    scrubVideo.src = url;
    scrubVideo.load();
    scrubVideo.addEventListener("seeked", () => {
      const render = getDraw();
      if (rendered > 0.002 && render?.(scrubVideo, scrubVideo.videoWidth, scrubVideo.videoHeight)) activate();
    });
    scrubVideo.addEventListener(
      "loadedmetadata",
      () => {
        if (Number.isFinite(scrubVideo.duration) && scrubVideo.duration > 0) duration = scrubVideo.duration;
        scrubVideo.pause();
        if (rendered > 0.002) renderAt(rendered);
        harvest(url);
      },
      { once: true },
    );
  }

  const onIntent = () => {
    userInteracted = true;
    getDraw();
    startStream();
  };
  ["wheel", "touchstart", "pointerdown", "keydown"].forEach((evt) =>
    window.addEventListener(evt, onIntent, { once: true, passive: true }),
  );
  const warmup = () => {
    if (prefersReducedMotion || saveData) return;
    window.setTimeout(() => {
      if ("requestIdleCallback" in window) window.requestIdleCallback(() => startStream(), { timeout: 2000 });
      else startStream();
    }, 900);
  };
  if (document.readyState === "complete") warmup();
  else window.addEventListener("load", warmup, { once: true });

  const tick = () => {
    const diff = target - rendered;
    rendered = Math.abs(diff) > 0.0006 ? rendered + diff * 0.22 : target;
    renderAt(rendered);
    updateUi(rendered);
    rafId = Math.abs(target - rendered) > 0.0006 ? window.requestAnimationFrame(tick) : null;
  };
  const ensureTick = () => {
    if (!rafId) rafId = window.requestAnimationFrame(tick);
  };

  window.addEventListener(
    "scroll",
    () => {
      if (prefersReducedMotion) return;
      if (!streamStarted && window.scrollY > 2) startStream();
      target = runwayProgress();
      ensureTick();
    },
    { passive: true },
  );

  stageButtons.forEach((button, index) => {
    button.addEventListener("click", () => {
      if (!streamStarted) startStream();
      const goal = Number.parseFloat(button.dataset.targetProgress ?? "0");
      selectStage(index);
      const scrollable = heroRunway ? heroRunway.offsetHeight - window.innerHeight : 0;
      if (heroRunway && scrollable > 20 && !prefersReducedMotion) {
        const top = heroRunway.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: top + goal * scrollable, behavior: "smooth" });
      } else {
        target = goal;
        ensureTick();
      }
    });
  });

  selectStage(0);
  target = runwayProgress();
  rendered = target;
  updateUi(rendered);
  if (rendered > 0.002) renderAt(rendered);
}

/* ---------- Research index hover preview ---------- */
const previewRoot = document.querySelector("[data-preview-root]");
const previewCard = document.querySelector("[data-preview-card]");
if (previewRoot && previewCard && window.matchMedia("(hover: hover) and (min-width: 961px)").matches) {
  const img = previewCard.querySelector("img");
  let x = 0, y = 0, cx = 0, cy = 0, raf = null, visible = false;
  const loop = () => {
    cx += (x - cx) * 0.18;
    cy += (y - cy) * 0.18;
    previewCard.style.setProperty("--x", `${cx.toFixed(1)}px`);
    previewCard.style.setProperty("--y", `${cy.toFixed(1)}px`);
    raf = visible || Math.abs(x - cx) > 0.5 ? requestAnimationFrame(loop) : null;
  };
  previewRoot.querySelectorAll(".study").forEach((study) => {
    const summary = study.querySelector("summary");
    const src = study.dataset.preview;
    if (src) new Image().src = src;
    summary.addEventListener("pointerenter", (e) => {
      if (study.open) return;
      if (img.getAttribute("src") !== src) img.src = src;
      x = e.clientX + 28;
      y = e.clientY - 90;
      if (!visible) { cx = x; cy = y; }
      visible = true;
      previewCard.classList.add("is-visible");
      if (!raf) raf = requestAnimationFrame(loop);
    });
    summary.addEventListener("pointermove", (e) => {
      x = e.clientX + 28;
      y = e.clientY - 90;
    });
    summary.addEventListener("pointerleave", () => {
      visible = false;
      previewCard.classList.remove("is-visible");
    });
    study.addEventListener("toggle", () => {
      if (study.open) {
        visible = false;
        previewCard.classList.remove("is-visible");
      }
    });
  });
}

/* ---------- Copy email ---------- */
document.querySelectorAll("[data-copy-email]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const label = btn.querySelector("[data-copy-label]") || btn;
    try {
      await navigator.clipboard.writeText(btn.dataset.copyEmail);
      label.textContent = "Copied to clipboard";
    } catch {
      label.textContent = btn.dataset.copyEmail;
    }
    window.setTimeout(() => (label.textContent = "Copy email"), 2200);
  });
});

/* ---------- Scroll reveal ---------- */
const revealItems = document.querySelectorAll("[data-reveal]");
if (prefersReducedMotion || !("IntersectionObserver" in window)) {
  revealItems.forEach((el) => el.classList.add("is-visible"));
} else {
  document.documentElement.classList.add("reveal-ready");
  const io = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        obs.unobserve(entry.target);
      });
    },
    { threshold: 0.1, rootMargin: "0px 0px -40px" },
  );
  revealItems.forEach((el) => {
    if (el.getBoundingClientRect().top < window.innerHeight * 1.02) el.classList.add("is-visible");
    else io.observe(el);
  });
}

window.addEventListener("load", async () => {
  if (!window.location.hash) return;
  const el = document.querySelector(window.location.hash);
  if (!el) return;
  if (document.fonts?.ready) await document.fonts.ready;
  requestAnimationFrame(() => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80, behavior: "instant" }));
});
