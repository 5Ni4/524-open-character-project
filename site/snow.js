(() => {
  "use strict";

  const sky = document.querySelector(".sky-weather");
  if (!sky) return;

  const scene = sky.parentElement;
  const art = scene.querySelector(".sky-art img, .album-illustration img");
  if (!art) return;
  const copy = scene.querySelectorAll("h1, p, .sky-links a");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const random = (min, max) => min + Math.random() * (max - min);
  const clamp = n => Math.min(1, Math.max(0, n));
  const tau = Math.PI * 2;
  let width, height, face, words, flakes;
  let visible = true, frame = 0, last = 0, time = 0;

  // Paint one soft-edged sprite for every out-of-focus flake to share.
  const fluff = document.createElement("canvas");
  fluff.width = fluff.height = 48;
  const soft = fluff.getContext("2d");
  if (!soft) return;
  const glow = soft.createRadialGradient(24, 24, 0, 24, 24, 24);
  glow.addColorStop(0, "#fff");
  glow.addColorStop(.32, "#ffffffeb");
  glow.addColorStop(.7, "#f1fcff66");
  glow.addColorStop(1, "#f1fcff00");
  soft.fillStyle = glow;
  soft.fillRect(0, 0, 48, 48);

  function crystal(x, y, r, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.lineWidth = r * .16;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r);
      ctx.moveTo(-.23 * r, -.78 * r);
      ctx.lineTo(0, -.55 * r);
      ctx.lineTo(.23 * r, -.78 * r);
      ctx.rotate(tau / 6);
    }
    ctx.stroke();
    ctx.restore();
  }

  function scatter() {
    const area = width * height;
    const scale = Math.min(1, Math.sqrt(area / 370000) * .42 + .64);
    const field = [];
    // The larger, nearer flakes travel farther in the same time as the fine powder.
    function layer(kind, count, radius, speed, opacity) {
      count = Math.ceil(count);
      for (let i = 0; i < count; i++) {
        const ice = kind === "crystal";
        const start = ice ? (i + random(.18, .82)) / count : Math.random();
        field.push({
          kind, x: start * width, y: Math.random() * height,
          r: random(...radius) * scale, alpha: random(...opacity),
          speed: random(...speed) * scale, phase: random(0, tau),
          sway: random(.61, 1.4), spin: random(-.31, .31),
        });
      }
    }
    layer("powder", area / 3950 + 12, [1.1, 2.1], [12, 24], [.33, .83]);
    layer("soft", area / 8700 + 7, [3.5, 5.8], [20, 39], [.68, 1]);
    layer("soft", area / 33500 + 1, [7, 12], [30, 50], [.26, .65]);
    layer("crystal", area / 85000 + 1, [8, 13], [17, 29], [.71, .95]);
    // Stagger two larger crystals in the open sky. Even the short gallery
    // header has room to see a whole snowflake while its neighbour drifts out.
    const gallery = scene.classList.contains("album-title");
    const edge = gallery ? Math.max(...words.map(b => b.right)) : 0;
    const gap = gallery ? face.x - face.rx - edge : width;
    const r = 13 * scale;
    const offset = random(.15, .30);
    const lanes = gallery ? [.36, .69] : width < height ? [.064, .92] : [.47, .92];
    for (let i = 0; i < 2; i++) {
      const anchor = edge + gap * lanes[i];
      field.push({ kind: "crystal", r, anchor, x: anchor,
        y: (offset + i * .5) * (height + 2 * r) - r, alpha: .94,
        speed: 22 * scale, phase: random(0, tau), sway: random(.6, 1),
        spin: random(.12, .23) * (i ? 1 : -1) });
    }
    return field;
  }

  // Use the actual crop of sky.webp. The phone hero crops on the right,
  // and the wide gallery banner places the same illustration after its title.
  function layout() {
    const bounds = sky.getBoundingClientRect();
    const image = art.getBoundingClientRect();
    const position = parseFloat(getComputedStyle(art).objectPosition) / 100 || 0;
    const w = image.height * Number(art.getAttribute("width")) / Number(art.getAttribute("height"));
    face = {
      x: image.left - bounds.left + (image.width - w) * position + .267 * w,
      y: image.top - bounds.top + image.height * .48,
      rx: w * .091, ry: image.height * .16,
    };
    const range = document.createRange();
    words = Array.from(copy, el => {
      range.selectNodeContents(el);
      const rect = range.getBoundingClientRect();
      return { left: rect.left - bounds.left, top: rect.top - bounds.top,
        right: rect.right - bounds.left, bottom: rect.bottom - bounds.top };
    });
    const dpr = Math.min(devicePixelRatio || 1, 2);
    // Keep the printed colours of 524 out of the blue light on the sky.
    scene.style.setProperty("--snow-light",
      `radial-gradient(${face.rx * 2.5}px ${face.ry * 2.5}px at ${face.x}px ${face.y}px, transparent 50%, black)`);
    if (width !== bounds.width || height !== bounds.height) {
      width = bounds.width;
      height = bounds.height;
      flakes = scatter();
    }
    const pixels = Math.round(width * dpr), lines = Math.round(height * dpr);
    if (canvas.width !== pixels) canvas.width = pixels;
    if (canvas.height !== lines) canvas.height = lines;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = ctx.strokeStyle = "#faffff";
    ctx.lineCap = ctx.lineJoin = "round";
    paint(0);
  }

  // Feather the quiet areas so a passing crystal never blinks out at a hard edge.
  function visibility(x, y, r) {
    const dx = (x - face.x) / (face.rx + r);
    const dy = (y - face.y) / (face.ry + r);
    let alpha = clamp((dx * dx + dy * dy - 1) / 1.45);
    for (const b of words) {
      const edge = Math.max(b.left - x, x - b.right, b.top - y, y - b.bottom);
      alpha = Math.min(alpha, clamp((edge - r - 1) / 20));
    }
    return alpha;
  }

  function paint(dt) {
    ctx.clearRect(0, 0, width, height);
    const breeze = 5 * Math.sin(time * .51) + 3 * Math.cos(time * .93);
    for (const f of flakes) {
      const wave = time * f.sway + f.phase;
      f.y += dt * f.speed * (1 + .09 * Math.sin(wave));
      f.x = f.anchor === undefined
        ? f.x + dt * (breeze + f.speed * (.12 + .37 * Math.cos(wave)))
        : f.anchor + f.r * (Math.sin(wave) + .6 * Math.sin(time * .51));
      const {r} = f;
      if (f.y > height + r) {
        f.y = -r;
        if (f.anchor === undefined) f.x = Math.random() * width;
      }
      if (f.x < -r) f.x += width + r * 2;
      if (f.x > width + r) f.x -= width + r * 2;
      const {x, y} = f;
      ctx.globalAlpha = f.alpha * visibility(x, y, r);
      if (ctx.globalAlpha < .015) continue;
      if (f.kind === "crystal") {
        crystal(x, y, r, f.phase + time * f.spin + .19 * Math.sin(wave));
      } else if (f.kind === "soft") {
        ctx.drawImage(fluff, x - r, y - r, 2 * r, 2 * r);
      } else {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, tau);
        ctx.fill();
      }
    }
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (last && now - last < 16) return;
    const dt = last ? Math.min((now - last) / 1000, .05) : 0;
    time += dt;
    last = now;
    paint(dt);
  }
  function sync() {
    const enabled = document.body.dataset.weather === "snowy";
    if (enabled && !canvas.isConnected) {
      sky.append(canvas);
      layout();
    } else if (!enabled && canvas.isConnected) {
      canvas.remove();
      scene.style.removeProperty("--snow-light");
    }
    cancelAnimationFrame(frame);
    last = 0;
    if (enabled && visible && !document.hidden && !still.matches) frame = requestAnimationFrame(tick);
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(sky);
  }
  const resize = () => { if (canvas.isConnected) layout(); };
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(sky);
  else window.addEventListener("resize", resize);
  document.fonts?.ready.then(resize);
  still.addEventListener("change", sync);
  window.addEventListener("524-weather-change", sync);
  document.addEventListener("visibilitychange", sync);
  sync();
})();
