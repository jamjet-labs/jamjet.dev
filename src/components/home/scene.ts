// The landscape follows the demo. It reads the recorder's mode and never changes it.
// Units are the artwork's own: 1440 wide, 680 high.
const W = 1440, H = 680;
const INK = '#292a25';
// The holding pattern: a flat loop in front of the sun, clear of the headline.
const LOOP = { x: 1030, y: 140, rx: 140, ry: 56 };

type Bird = {
  x: number; y: number; vx: number; vy: number; size: number; beat: number; rest: number;
  wide: number; high: number; pace: number; mid: number; wait: number; age: number; task: 'hold' | 'leave' | 'land' | 'perched' | 'gone';
};

const between = (a: number, b: number) => a + Math.random() * (b - a);
// Same fade as the artwork, so nothing drifts behind the text.
const clear = (x: number) => Math.min(1, Math.max(0, (x / W - .46) / .2));

// Returns a function that stops everything, for when the page is swapped out.
export function startScene(): () => void {
  const ac = new AbortController(), heard = { signal: ac.signal, passive: true } as const;
  let dead = false;
  const world = document.querySelector<HTMLElement>('[data-world]')!;
  const device = document.querySelector<HTMLElement>('#recorder');
  const toggle = document.querySelector<HTMLButtonElement>('[data-motion]');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const follow = () => { world.dataset.mode = device?.dataset.mode ?? 'waiting'; };
  follow();
  const watch = new MutationObserver(() => { follow(); react(); });
  if (device) watch.observe(device, { attributeFilter: ['data-mode'] });

  const sky = world.querySelector<HTMLCanvasElement>('[data-sky]')!;
  const mist = world.querySelector<HTMLCanvasElement>('[data-mist]')!;
  const pen = sky.getContext('2d')!, haze = mist.getContext('2d')!;
  const layers = [...world.querySelectorAll<SVGElement>('[data-depth]')];
  const perches: [number, number][] = JSON.parse(world.dataset.perches!);

  let paused = false, onScreen = true, flow = 1, frame = 0, last = 0, clock = 0, seen = world.dataset.mode;
  let lean = 0, leanTo = 0;
  // The birds are the agents and the pointer is the person they wait on. They come to it and circle.
  let lure: { x: number; y: number; at: number } | null = null;
  const copy = [...(world.closest('.illustration')?.querySelectorAll('h1, p') ?? [])];
  const lured = () => lure && performance.now() - lure.at < 4500 ? lure : null;
  function point(e: PointerEvent) {
    const r = world.getBoundingClientRect();
    let px = e.clientX;
    // Never crowd the words: over the headline or the promise they wait just beside it.
    for (const el of copy) {
      const words = document.createRange(); words.selectNodeContents(el); // the words, not the full-width block
      const c = words.getBoundingClientRect();
      if (e.clientY > c.top - 30 && e.clientY < c.bottom + 30 && px > c.left - 30 && px < c.right + 110) px = c.right + 110;
    }
    if (px > r.right - 40 && px !== e.clientX) { lure = null; return; }
    const x = (px - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
    // Stay above the recorder, so they hover over the buttons instead of hiding behind them.
    const floor = device ? (device.getBoundingClientRect().top - r.top) / r.height * H - 84 : H;
    lure = y > -40 && y < H ? { x: Math.max(40, Math.min(W - 40, x)), y: Math.max(26, Math.min(y, floor)), at: performance.now() } : null;
  }

  const flock: Bird[] = Array.from({ length: 9 }, (_, i) => hatch(i));
  function hatch(i: number): Bird {
    return {
      x: 800 + i * 25 + between(-8, 8), y: 352 + between(-8, 8), vx: between(10, 30), vy: between(-70, -50),
      size: between(.82, 1.5), beat: between(0, 7), rest: between(0, 7),
      wide: between(.72, 1.14), high: between(.6, 1.35), pace: between(36, 47), mid: LOOP.y, wait: i * .16 + .5, age: 0, task: 'hold',
    };
  }
  const banks = Array.from({ length: 11 }, (_, i) => ({ x: between(380, W), y: 330 + (i % 4) * 52 + between(-16, 16), w: between(300, 620), h: between(44, 92), a: between(.34, .72), v: between(7, 19) }));
  const specks = Array.from({ length: 54 }, () => ({ x: between(560, W), y: between(20, 500), r: between(.5, 1.7), a: between(.14, .46), v: between(8, 26), s: between(0, 7) }));

  const puff = document.createElement('canvas');
  puff.width = puff.height = 128;
  const p = puff.getContext('2d')!, g = p.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(247,244,235,1)'); g.addColorStop(.45, 'rgba(247,244,235,.5)'); g.addColorStop(1, 'rgba(247,244,235,0)');
  p.fillStyle = g; p.fillRect(0, 0, 128, 128);

  function fit() {
    const { clientWidth: w, clientHeight: h } = world, dpr = Math.min(devicePixelRatio || 1, 2);
    sky.width = w * dpr; sky.height = h * dpr;
    mist.width = w / 2; mist.height = h / 2; // It is blur. Half size is plenty.
    if (world.dataset.live !== undefined) draw();
  }

  function steer(b: Bird, i: number, dt: number) {
    if (b.task === 'gone' || b.task === 'perched') return;
    if ((b.wait -= dt) > 0 && b.age === 0) return;
    b.age += dt;
    let tx: number, ty: number, speed = b.pace, turn = 58;
    if (b.task === 'hold') {
      const lead = lured(), cx = lead ? lead.x : LOOP.x, cy = lead ? lead.y : LOOP.y;
      const rx = (lead ? 96 : LOOP.rx) * b.wide, ry = (lead ? 40 : LOOP.ry) * b.high;
      const at = Math.atan2((b.y - cy) / ry, (b.x - cx) / rx) + .5, far = Math.hypot(b.x - cx, b.y - cy);
      tx = cx + Math.cos(at) * rx; ty = cy + Math.sin(at) * ry;
      b.mid = cy;
      if (lead) { speed = Math.min(240, b.pace + 14 + Math.max(0, far - 80) * 1.15); turn = 80 + Math.min(210, far); }
      else speed = Math.max(b.y > 235 ? 74 : 0, Math.min(150, b.pace + Math.max(0, far - 250) * .6));
    } else if (b.task === 'leave') {
      if (b.wait > 0) { tx = b.x + b.vx; ty = b.y + b.vy; }
      else { tx = W + 120; ty = 34 + i * 9; speed = 168; turn = 150; }
    } else {
      [tx, ty] = perches[i % perches.length];
      const gap = Math.hypot(tx - b.x, ty - b.y);
      speed = Math.min(104, 16 + gap * .8); turn = 190;
      if (gap < 4) { b.x = tx; b.y = ty; b.task = 'perched'; return; }
    }
    const d = Math.hypot(tx - b.x, ty - b.y) || 1;
    let ax = tx === b.x ? 0 : (tx - b.x) / d * speed - b.vx, ay = (ty - b.y) / d * speed - b.vy;
    if (b.task === 'hold') for (const o of flock) {
      const ox = b.x - o.x, oy = b.y - o.y, near = Math.hypot(ox, oy);
      if (o !== b && near < 42 && near > 0) { ax += ox / near * (42 - near) * 1.5; ay += oy / near * (42 - near) * 1.1; }
    }
    const force = Math.hypot(ax, ay) || 1, most = Math.min(force, turn * dt) / force;
    b.vx += ax * most; b.vy += ay * most;
    b.x += b.vx * dt; b.y += b.vy * dt;
    // Wings work harder on the climb and rest on the glide.
    b.beat += dt * (b.vy < -12 || b.task !== 'hold' || Math.hypot(b.vx, b.vy) > 66 ? 13 : 8.5);
    b.rest += dt * .8;
    if (b.x > W + 60) b.task = 'gone';
  }

  function bird(b: Bird) {
    if (b.task === 'gone' || (b.age === 0 && b.wait > 0)) return;
    pen.save();
    pen.translate(b.x, b.y);
    pen.globalAlpha = Math.min(1, b.age * 2.2);
    if (b.task === 'perched') {
      pen.scale(b.size, b.size);
      pen.beginPath(); pen.ellipse(0, 0, 3.1, 5.4, .35, 0, 7); pen.ellipse(2.3, -5.8, 2.3, 2.1, 0, 0, 7); pen.fill();
      pen.restore(); return;
    }
    // Nearer at the front of the loop, smaller behind it.
    const near = b.task === 'hold' ? .78 + Math.max(-1, Math.min(1, (b.y - b.mid) / 60)) * .24 : .78;
    const s = b.size * near, way = b.vx < 0 ? -1 : 1, side = Math.min(1, Math.abs(b.vx) / 46);
    const work = b.task === 'hold' && b.vy > -12 && Math.hypot(b.vx, b.vy) < 66 ? Math.max(.12, Math.min(1, Math.sin(b.rest) * 1.5 + .45)) : 1;
    const lift = Math.sin(b.beat) * work + (1 - work) * .34;
    pen.rotate(Math.max(-.45, Math.min(.45, b.vy / 130)) * way);
    pen.scale(s * way, s);
    for (const wing of [-1, 1]) {
      const span = wing * (wing > 0 ? 21 - side * 4 : 23), tip = -lift * 13 + 1, elbow = -4.5 - lift * 5;
      pen.beginPath();
      pen.moveTo(wing * -1.5, -1.2);
      pen.quadraticCurveTo(span * .3, elbow - 1, span * .52, elbow);
      pen.quadraticCurveTo(span * .8, (elbow + tip) / 2 - 1.6, span, tip);
      pen.quadraticCurveTo(span * .7, (elbow + tip) / 2 + 2.2, span * .46, elbow + 4.4);
      pen.quadraticCurveTo(span * .2, elbow + 6, wing * 1.5, 2.6);
      pen.closePath(); pen.fill();
    }
    pen.beginPath(); pen.ellipse(1.5, .7, 3 + side * 5, 2.2, 0, 0, 7); pen.fill();
    pen.restore();
  }

  function draw() {
    haze.setTransform(mist.width / W, 0, 0, mist.height / H, 0, 0);
    haze.clearRect(0, 0, W, H);
    for (const b of banks) {
      haze.globalAlpha = b.a * (.82 + .18 * Math.sin(clock * .3 + b.x * .004));
      haze.drawImage(puff, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
    }
    pen.setTransform(sky.width / W, 0, 0, sky.height / H, 0, 0);
    pen.clearRect(0, 0, W, H);
    pen.fillStyle = INK;
    for (const s of specks) {
      pen.globalAlpha = s.a * clear(s.x);
      pen.beginPath(); pen.ellipse(s.x, s.y, s.r * 1.5, s.r, s.s, 0, 7); pen.fill();
    }
    pen.globalAlpha = 1;
    flock.forEach(bird);
    for (const l of layers) l.style.transform = `translate3d(${(-lean * Number(l.dataset.depth)).toFixed(2)}px,0,0)`;
  }

  const moving = () => !paused && onScreen && !document.hidden && world.dataset.mode !== 'stopped';
  function tick(now: number) {
    if (dead || !world.isConnected) { stop(); return; }
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    // A crash stops the world almost at once. A restart brings it back up to speed.
    const go = moving();
    flow = go ? Math.min(1, flow + dt / .7) : Math.max(0, flow - dt / .16);
    const step = dt * flow; clock += step;
    flock.forEach((b, i) => steer(b, i, step));
    for (const b of banks) { b.x += b.v * step; if (b.x - b.w / 2 > W) b.x = 420 - b.w / 2; }
    for (const s of specks) {
      s.x += s.v * step; s.y += Math.sin(clock * .7 + s.s) * 5 * step; s.s += step * .5;
      if (s.x > W + 6) { s.x = 560; s.y = between(20, 500); }
    }
    lean += (leanTo - lean) * Math.min(1, step * 3.2);
    draw();
    frame = flow > 0 || go ? requestAnimationFrame(tick) : 0;
  }
  function wake() { if (!dead && !frame && !still.matches && moving()) { last = performance.now(); frame = requestAnimationFrame(tick); } }

  function react() {
    const mode = world.dataset.mode!;
    if (mode === seen) return;
    const before = seen; seen = mode;
    if (mode === 'approved') flock.forEach((b, i) => { b.task = 'leave'; b.wait = i * .11; });
    if (mode === 'refused') flock.forEach(b => { b.task = 'land'; });
    if (mode === 'waiting') {
      if (before === 'approved') flock.forEach((_, i) => { flock[i] = hatch(i); });
      else flock.forEach((b, i) => { if (b.task !== 'hold') { b.task = 'hold'; b.vy = -60 - i * 3; } });
    }
    wake();
  }

  function begin() {
    if (still.matches) { cancelAnimationFrame(frame); frame = 0; delete world.dataset.live; if (toggle) toggle.hidden = true; return; }
    world.dataset.live = '';
    if (toggle) toggle.hidden = false;
    fit(); wake();
  }
  toggle?.addEventListener('click', () => {
    paused = !paused;
    toggle.setAttribute('aria-pressed', String(paused));
    wake();
  }, heard);
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { leanTo = e.clientX / innerWidth * 2 - 1; point(e); } }, heard);
  addEventListener('pointerdown', point, heard);
  document.documentElement.addEventListener('pointerleave', () => { lure = null; }, heard);
  document.addEventListener('visibilitychange', wake, heard);
  const inView = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; wake(); }), sized = new ResizeObserver(fit);
  inView.observe(world); sized.observe(world);
  still.addEventListener('change', begin, heard);
  begin();
  function stop() {
    dead = true; ac.abort(); cancelAnimationFrame(frame); frame = 0;
    watch.disconnect(); inView.disconnect(); sized.disconnect();
  }
  return stop;
}
