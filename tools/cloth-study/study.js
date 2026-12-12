import { layoutStory } from '../../src/storyLayout.js?v=edge-pull-1';
import { paintLinen } from '../../src/linenBacking.js';
import { scientificBorderRows } from '../../src/scientificBorders.js';
import { advance, clamp, exposure, springState } from './surface.js';
import { makeRenderer, current, height, margin } from './renderer.js';

const $ = id => document.getElementById(id);
const mesh = $('mesh'), flat = $('flat');
const panel = layoutStory([], 960, 201).panels[0];
const width = panel.sourceWidth;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const descriptions = {
  current: 'The centre stays flat. Each wing slides out from behind it, with painted shadows at the joins.',
  box: 'The inner tucks release first. Watch the cloth turn back on itself beneath each rounded lip.',
  soft: 'The folds open together. Watch the lower border hang under its own weight, then straighten as tension builds.',
  wave: 'The right edge leads. Watch the folds release one by one towards the left as the lower hem catches up.'
};

async function swatch() {
  const top = scientificBorderRows(panel.id, 'top')[0];
  const bottom = scientificBorderRows(panel.id, 'bottom')[0];
  const [scene, band] = await Promise.all([panel.atlas.file, top.atlas.file].map(async file => {
    const image = $(file) || new Image();
    if (!image.src) image.src = '../../' + file;
    if (!image.complete) await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(Error('Missing atlas ' + file));
    });
    if (!image.naturalWidth) throw Error('Missing atlas ' + file);
    return image;
  }));
  const texture = document.createElement('canvas');
  texture.width = 2048;
  texture.height = 512;
  const ctx = texture.getContext('2d');
  ctx.scale(texture.width / width, texture.height / height);
  paintLinen(ctx, width, height);
  const hem = (height - 201) / 2;
  ctx.drawImage(scene, 0, panel.crop.y, panel.crop.width, panel.crop.height, 0, hem, width, 201);
  for (const [row, y] of [[top, 0], [bottom, height - hem]]) {
    ctx.drawImage(band, 0, row.top, band.width, row.bottom - row.top, 0, y, width, hem);
  }
  return texture;
}

async function start() {
  const texture = await swatch();
  let draw;
  try {
    draw = makeRenderer(mesh, texture, panel);
    $('status').hidden = true;
  } catch (error) {
    $('status').textContent = error.message;
    $('status').style.position = 'static';
    document.querySelectorAll('[data-mode]:not([data-mode=current])').forEach(b => b.disabled = true);
  }
  const tabs = document.querySelectorAll('[data-mode]');
  let mode, playing = false, direction = 1, phase, state, last = 0, frame = 0, dwell = 0;
  const progress = () => .5 - .5 * Math.cos(Math.PI * phase);
  function paint() {
    const p = progress();
    $('pull').value = Math.round(1000 * p);
    $('position').textContent = Math.round(p * 100) + '%';
    $('mass').textContent = $('weight').value + '%';
    if (mode !== 'current') {
      const line = draw(mode, state, $('weight').value / 100);
      $('yarn').setAttribute('d', line.map(({ x, depth }, i) =>
        (i ? 'L' : 'M') + (3 + x * 154 / width).toFixed(2) + ' ' + (5 + depth * .15).toFixed(2)).join(''));
    }
    if (!$('reference').hidden) current(flat, texture, panel, exposure(p));
  }
  function tick(now) {
    frame = 0;
    const dt = Math.max(0, Math.min(.065, (now - last) / 1000)) * Number($('speed').value);
    last = now;
    if (playing && dwell > 0) dwell -= dt;
    else if (playing) {
      phase = clamp(phase + direction * dt / 3.4);
      // The first RAF timestamp can precede the click within the same frame.
      // Only arriving at the destination ends a stroke.
      if (phase === (direction > 0 ? 1 : 0)) {
        direction *= -1;
        dwell = .48;
        if (!$('loop').checked) setPlaying(false);
        controls();
      }
    }
    const p = progress();
    advance(state, p, dt, mode, $('weight').value / 100);
    const moving = mode !== 'current' && state.some(s => Math.abs(s.p - p) + Math.abs(s.v) > .0001);
    if (!moving) state = springState(p);
    paint();
    if (playing || moving) frame = requestAnimationFrame(tick);
  }
  function request() {
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function controls() {
    $('play').querySelector('span').textContent = playing ? 'Pause' : 'Play';
    $('play').querySelector('path').setAttribute('d', playing ? 'M5 4H8V16H5ZM12 4H15V16H12Z' : 'M5 3L16 10L5 17Z');
    const reverse = phase === 1 || (phase !== 0 && direction > 0);
    $('reverse').title = reverse ? 'Play toward folded' : 'Play toward flat';
    $('reverse').setAttribute('aria-label', $('reverse').title);
    $('reverse').querySelector('svg').style.transform = reverse ? '' : 'scaleX(-1)';
  }
  function setPlaying(on) {
    playing = on;
    if (on) {
      if (phase === 1 || phase === 0) direction = phase === 1 ? -1 : 1;
      dwell = 0;
      request();
    }
    controls();
  }
  function select(modeName) {
    mode = modeName;
    for (const tab of tabs) {
      const selected = tab.dataset.mode === mode;
      tab.setAttribute('aria-pressed', selected);
      if (selected) $('active').textContent = tab.textContent;
    }
    const reference = mode === 'current';
    mesh.hidden = reference;
    $('reference').hidden = !reference && !$('compare').checked;
    $('current-label').hidden = reference;
    $('compareLabel').hidden = reference;
    $('profile').hidden = reference;
    $('weight').disabled = reference;
    $('description').textContent = descriptions[mode];
    paint();
  }
  function seek(p) {
    setPlaying(false);
    phase = Math.acos(1 - 2 * clamp(p)) / Math.PI;
    controls();
    if (reduced.matches || mode === 'current' || Math.abs(progress() - state[0].p) > .12) {
      state = springState(progress());
    } else state[0] = { p: progress(), v: 0 };
    request();
  }
  function reset() {
    setPlaying(false);
    direction = 1;
    phase = .51;
    state = springState(progress());
    $('speed').value = '1';
    $('weight').value = 65;
    $('loop').checked = !reduced.matches;
    $('compare').checked = false;
    controls();
    select(draw ? 'soft' : 'current');
  }
  function resize() {
    const pixels = Math.min(2200, Math.round((mesh.hidden ? flat : mesh).clientWidth * Math.max(1.5, devicePixelRatio)));
    for (const canvas of [mesh, flat]) {
      canvas.width = pixels;
      canvas.height = Math.round(pixels * (height + 2 * margin) / (width + 2 * margin));
    }
    paint();
  }
  for (const tab of tabs) tab.onclick = () => select(tab.dataset.mode);
  $('pull').oninput = e => seek(e.target.value / 1000);
  for (const canvas of [mesh, flat]) {
    let origin;
    canvas.onpointerdown = e => {
      canvas.setPointerCapture(e.pointerId);
      origin = { x: e.clientX, p: progress(), sign: e.offsetX < canvas.clientWidth / 2 ? -1 : 1 };
      setPlaying(false);
    };
    canvas.onpointermove = e => {
      if (canvas.hasPointerCapture(e.pointerId)) seek(origin.p + origin.sign * (e.clientX - origin.x) * 3 / canvas.clientWidth);
    };
  }
  $('weight').oninput = paint;
  $('play').onclick = () => setPlaying(!playing);
  $('reverse').onclick = () => { direction *= -1; setPlaying(true); };
  $('replay').onclick = () => { phase = 0; state = springState(0); setPlaying(true); };
  $('reset').onclick = reset;
  $('compare').onchange = () => select(mode);
  reduced.onchange = () => { if (reduced.matches) reset(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPlaying(false); });
  reset();
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(mesh);
  observer.observe(flat);
}
await start().catch(error => { $('status').textContent = 'Unable to prepare the cloth. ' + error.message; });
