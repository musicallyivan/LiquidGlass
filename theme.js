(function liquidGlass() {
  const bar = document.querySelector(".Root__now-playing-bar");
  if (!window.Spicetify?.Player?.addEventListener || !bar) return setTimeout(liquidGlass, 300);

  const bg = document.createElement("div");
  bg.id = "lg-bg";
  document.body.prepend(bg);

  const cover = () => {
    const meta = Spicetify.Player.data?.item?.metadata;
    const uri = meta?.image_xlarge_url || meta?.image_url;
    if (uri) bg.style.backgroundImage = `url("${uri.replace("spotify:image:", "https://i.scdn.co/image/")}")`;
  };
  Spicetify.Player.addEventListener("songchange", cover);
  cover();

  // Refracción: un mapa de desplazamiento que curva la luz solo en el borde
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("style", "position:absolute;width:0;height:0");
  svg.innerHTML = `<filter id="lg-lens" x="0" y="0" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
    <feImage result="map" x="0" y="0" preserveAspectRatio="none"/>
    <feDisplacementMap in="SourceGraphic" in2="map" scale="45" xChannelSelector="R" yChannelSelector="G"/>
  </filter>`;
  document.body.append(svg);
  const filter = svg.querySelector("filter");
  const image = svg.querySelector("feImage");

  function buildMap() {
    const w = bar.offsetWidth, h = bar.offsetHeight;
    if (!w || !h) return;
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    const img = ctx.createImageData(w, h);
    const r = h / 2, bezel = Math.min(28, r);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = x + 0.5 - Math.min(Math.max(x + 0.5, r), w - r);
        const dy = y + 0.5 - r;
        const dist = Math.hypot(dx, dy) || 1;
        const k = Math.max(0, 1 - Math.max(0, r - dist) / bezel) ** 2;
        const i = (y * w + x) * 4;
        img.data[i] = 128 - (dx / dist) * k * 127;
        img.data[i + 1] = 128 - (dy / dist) * k * 127;
        img.data[i + 2] = 128;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    for (const el of [filter, image]) {
      el.setAttribute("width", w);
      el.setAttribute("height", h);
    }
    image.setAttribute("href", canvas.toDataURL());
    bar.classList.add("lg-lens");
  }
  new ResizeObserver(buildMap).observe(bar);

  // Reflejo que sigue al ratón
  bar.addEventListener("pointermove", (e) => {
    const box = bar.getBoundingClientRect();
    bar.style.setProperty("--lg-x", `${e.clientX - box.left}px`);
    bar.style.setProperty("--lg-y", `${e.clientY - box.top}px`);
  });
})();

// Quita fondos opacos y degradados que tapan el cristal, aunque Spotify cambie los nombres de clase
(function clearOpaque() {
  const roots = document.querySelectorAll(".Root__main-view, .Root__right-sidebar");
  if (!roots.length) return setTimeout(clearOpaque, 500);
  const isDark = (color) => {
    const [r, g, b, a = 1] = (color.match(/[\d.]+/g) || []).map(Number);
    return b !== undefined && a > 0.4 && Math.max(r, g, b) < 50;
  };
  const sweep = () => {
    for (const el of document.querySelectorAll(".Root__main-view *, .Root__right-sidebar *")) {
      const inPanel = !!el.closest(".Root__right-sidebar");
      // La portada o el vídeo grande se desvanece hacia el cristal
      if (inPanel && el.matches("img, video") && el.offsetWidth > 300) el.setAttribute("data-lg-fade", "");
      if (el.matches("button, button *, input, img, video, svg, svg *")) continue;
      if (inPanel && getComputedStyle(el).backgroundImage.includes("linear-gradient")) el.setAttribute("data-lg-clear", "");
      // Cabeceras: la foto se desvanece y las capas de color vacías desaparecen
      if (!inPanel && el.offsetWidth > 600 && el.offsetHeight > 80) {
        const css = getComputedStyle(el);
        if (css.backgroundImage.includes("url(")) el.setAttribute("data-lg-hero", "");
        else if (!el.childElementCount && (css.backgroundImage !== "none" || css.backgroundColor !== "rgba(0, 0, 0, 0)")) el.setAttribute("data-lg-clear", "");
      }
      if (el.offsetWidth > 200 && el.offsetHeight > 40 && isDark(getComputedStyle(el).backgroundColor)) {
        el.setAttribute("data-lg-clear", "");
      }
      for (const pseudo of ["::before", "::after"]) {
        if (getComputedStyle(el, pseudo).backgroundImage.includes("linear-gradient")) el.setAttribute("data-lg-nofade", "");
      }
    }
  };
  let timer;
  const schedule = () => { clearTimeout(timer); timer = setTimeout(sweep, 250); };
  new MutationObserver(schedule).observe(document.querySelector(".Root__top-container"), { childList: true, subtree: true });
  schedule();
})();

// Pantalla completa de cristal
(function glassFullscreen() {
  const P = window.Spicetify?.Player;
  if (!P?.addEventListener || !document.getElementById("lg-bg")) return setTimeout(glassFullscreen, 400);

  const view = document.createElement("div");
  view.id = "lg-full";
  view.hidden = true;
  view.innerHTML = `
    <div class="lg-art"></div>
    <button class="lg-close" aria-label="Salir de pantalla completa">✕</button>
    <img class="lg-cover" alt="">
    <div class="lg-panel">
      <div class="lg-title"></div><div class="lg-artist"></div>
      <input class="lg-seek" type="range" min="0" max="1000" value="0" aria-label="Posición">
      <div class="lg-time"><span></span><span></span></div>
      <div class="lg-buttons">
        <button data-a="back" aria-label="Anterior">⏮︎</button>
        <button data-a="togglePlay" class="lg-play" aria-label="Reproducir o pausar"></button>
        <button data-a="next" aria-label="Siguiente">⏭︎</button>
      </div>
    </div>`;
  document.body.append(view);

  const $ = (s) => view.querySelector(s);
  const seek = $(".lg-seek");
  const [now, total] = view.querySelectorAll(".lg-time span");
  const time = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
  let timer, seeking = false;

  const tick = () => {
    const pos = P.getProgress(), dur = P.getDuration() || 1;
    if (!seeking) seek.value = (pos / dur) * 1000;
    seek.style.setProperty("--p", `${seek.value / 10}%`);
    now.textContent = time(pos);
    total.textContent = time(dur);
    $(".lg-play").textContent = P.isPlaying() ? "⏸︎" : "▶︎";
  };
  const paint = () => {
    const meta = P.data?.item?.metadata || {};
    const uri = meta.image_xlarge_url || meta.image_url || "";
    const url = uri.replace("spotify:image:", "https://i.scdn.co/image/");
    $(".lg-cover").src = url;
    $(".lg-art").style.backgroundImage = `url("${url}")`;
    $(".lg-title").textContent = meta.title || "";
    $(".lg-artist").textContent = meta.artist_name || "";
    tick();
  };
  const open = () => {
    view.hidden = false;
    paint();
    timer = setInterval(tick, 500);
    view.requestFullscreen?.().catch(() => {});
    $(".lg-close").focus();
  };
  const close = () => {
    view.hidden = true;
    clearInterval(timer);
    if (document.fullscreenElement === view) document.exitFullscreen();
  };

  P.addEventListener("songchange", () => !view.hidden && paint());
  $(".lg-close").onclick = close;
  view.querySelector(".lg-buttons").onclick = (e) => {
    const action = e.target.dataset.a;
    if (action) { P[action](); setTimeout(tick, 150); }
  };
  seek.oninput = () => { seeking = true; seek.style.setProperty("--p", `${seek.value / 10}%`); };
  seek.onchange = () => { P.seek(Math.round((seek.value / 1000) * P.getDuration())); seeking = false; };
  document.addEventListener("keydown", (e) => e.key === "Escape" && !view.hidden && close());
  document.addEventListener("fullscreenchange", () => !document.fullscreenElement && !view.hidden && close());

  // El botón de pantalla completa de Spotify abre esta vista
  document.addEventListener("click", (e) => {
    if (!e.target.closest('[data-testid="fullscreen-mode-button"]')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    open();
  }, true);
})();

// Letra sincronizada y color de acento según la carátula
(function lyricsAndAccent() {
  const view = document.getElementById("lg-full");
  const P = window.Spicetify?.Player;
  if (!view || !Spicetify.CosmosAsync) return setTimeout(lyricsAndAccent, 400);

  const box = document.createElement("div");
  box.className = "lg-lyrics";
  view.append(box);
  let lines = [], rows = [], current = -1, loaded = "", timer;

  async function loadLyrics() {
    const uri = P.data?.item?.uri || "";
    if (view.hidden || uri === loaded) return;
    loaded = uri;
    lines = []; rows = []; current = -1;
    box.replaceChildren();
    view.classList.remove("lg-has-lyrics");
    if (!uri.startsWith("spotify:track:")) return;
    try {
      const res = await Spicetify.CosmosAsync.get(
        `https://spclient.wg.spotify.com/color-lyrics/v2/track/${uri.split(":")[2]}?format=json&vocalRemoval=false&market=from_token`);
      if (loaded !== uri || !res?.lyrics?.lines?.length) return;
      const synced = res.lyrics.syncType === "LINE_SYNCED";
      lines = synced ? res.lyrics.lines : [];
      rows = res.lyrics.lines.map((line) => {
        const p = document.createElement("p");
        p.textContent = line.words || "♪";
        if (synced) p.onclick = () => P.seek(Math.max(1, Number(line.startTimeMs)));
        return p;
      });
      box.replaceChildren(...rows);
      box.classList.toggle("lg-unsynced", !synced);
      box.scrollTop = 0;
      view.classList.add("lg-has-lyrics");
    } catch (error) {
      console.warn("LiquidGlass: sin letra", error);
    }
  }

  function follow() {
    if (!lines.length) return;
    const pos = P.getProgress();
    let i = -1;
    while (i + 1 < lines.length && Number(lines[i + 1].startTimeMs) <= pos) i++;
    if (i === current) return;
    rows[current]?.classList.remove("lg-now");
    current = i;
    rows[i]?.classList.add("lg-now");
    rows[Math.max(i, 0)]?.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  function accent() {
    const meta = P.data?.item?.metadata;
    const uri = meta?.image_url;
    if (!uri) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (P.data?.item?.metadata?.image_url !== uri) return;
      const c = document.createElement("canvas");
      c.width = c.height = 24;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0, 24, 24);
      const d = ctx.getImageData(0, 0, 24, 24).data;
      let best = [124, 196, 255], score = 30;
      for (let i = 0; i < d.length; i += 4) {
        const max = Math.max(d[i], d[i + 1], d[i + 2]);
        const s = (max - Math.min(d[i], d[i + 1], d[i + 2])) * (max / 255);
        if (s > score) { score = s; best = [d[i], d[i + 1], d[i + 2]]; }
      }
      // Se aclara para que contraste sobre el fondo oscuro
      const rgb = best.map((v) => Math.round(v + (255 - v) * 0.3));
      document.documentElement.style.setProperty("--spice-button", `rgb(${rgb})`);
      document.documentElement.style.setProperty("--spice-button-active", `rgb(${rgb})`);
      document.documentElement.style.setProperty("--spice-rgb-button", `${rgb}`);
    };
    img.src = uri.replace("spotify:image:", "https://i.scdn.co/image/");
  }

  P.addEventListener("songchange", () => { accent(); loadLyrics(); });
  new MutationObserver(() => {
    clearInterval(timer);
    if (view.hidden) return;
    current = -1;
    loadLyrics();
    timer = setInterval(follow, 250);
  }).observe(view, { attributes: true, attributeFilter: ["hidden"] });
  accent();
})();
