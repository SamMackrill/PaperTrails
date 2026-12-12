import { paintLinen } from '../../src/linenBacking.js';
import { ribbons, timelineFiles } from './ribbons.js';
import { BOUNDARY_DIVIDER_ATLAS, boundarySpecs, drawBoundaryDivider, drawFeatheredPanelSlice,
  fragmentEdgeFeathers } from '../../src/tapestryBoundaries.js';
import { height, margin, meshRenderer } from './renderer.js';
import { rows, clamp } from '../../src/edgePull.js?v=edge-pull-1';
import { focusAt, makeZones, materialAt, materialWidth, panelAt, panels, project, tension,
  travelRow, visibleFolds, yearAt } from './travel.js';

const $ = id => document.getElementById(id);
const canvas = $('cloth');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const artHeight = 201;
const boundaries = boundarySpecs(panels, artHeight);
const names = ['Constantinople', 'Reformation', 'Civil wars', 'Halley’s comet', 'Great Frost',
  'Industry', 'Revolutions', 'Telegraph', 'Electrification', 'World War I', 'Cold War', 'Space age'];
const range = p => p.from + '–' + p.to;

async function loadImages() {
  const files = timelineFiles();
  const images = new Map();
  await Promise.all([...files].map(async file => {
    const image = $(file) || new Image();
    if (!image.src) image.src = '../../' + file;
    if (!image.complete) await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(Error('Missing atlas ' + file));
    });
    if (!image.naturalWidth) throw Error('Missing atlas ' + file);
    images.set(file, image);
  }));
  return images;
}

// Use the same joined story art and linen under the motion test. Cache the
// composed textures on first sight, so panning never reloads an illustration.
function textureFor(panel, images) {
  const texture = document.createElement('canvas');
  texture.width = 2048;
  texture.height = 512;
  const ctx = texture.getContext('2d');
  const scale = texture.width / panel.sourceWidth;
  ctx.scale(scale, texture.height / height);
  paintLinen(ctx, panel.sourceWidth, height, panel.sourceX);
  const hem = (height - artHeight) / 2;
  const slice = { panel, left: 0, sourceX: panel.sourceX, width: panel.sourceWidth };
  drawFeatheredPanelSlice(ctx, images.get(panel.atlas.file), panel, slice, hem, artHeight,
    fragmentEdgeFeathers(slice, boundaries), scale);
  for (const b of boundaries) drawBoundaryDivider(ctx, images.get(BOUNDARY_DIVIDER_ATLAS), b, slice, hem, artHeight);
  for (const [side, y] of [['top', 0], ['bottom', height - hem]]) {
    const bands = ribbons(panel, side);
    const width = panel.sourceWidth / bands.length;
    bands.forEach((row, i) => ctx.drawImage(images.get(row.atlas.file), 0, row.top, row.atlas.width,
      row.bottom - row.top, i * width, y, width, hem));
  }
  return texture;
}

async function start() {
  const renderer = meshRenderer(canvas);
  const images = await loadImages();
  const textures = new Map(), zones = makeZones();
  const endYear = panels.at(-1).to;
  $('years').max = endYear;
  const labels = panels.map((panel, i) => {
    $('zone').add(new Option(range(panel) + ' · ' + names[i], i));
    const label = document.createElement('span');
    label.textContent = range(panel);
    $('zones').append(label);
    return label;
  });
  for (const year of [1400, 1500, 1600, 1700, 1800, 1900, endYear]) {
    const tick = document.createElement('span');
    tick.textContent = year;
    tick.style.left = 100 * (year - 1400) / (endYear - 1400) + '%';
    $('ticks').append(tick);
  }

  let cursor, viewport, playing, direction, transition, frame, last, drag, cssWidth;
  const weight = () => Number($('weight').value) / 100;
  const radius = () => viewport * Number($('span').value) / 200;
  const bound = x => clamp(x / materialWidth) * materialWidth;
  function paint() {
    const projections = Array.from({ length: rows + 1 }, (_, j) => project(zones, cursor, viewport, j / rows));
    const middle = projections[rows / 2];
    renderer.begin(viewport);
    const active = panelAt(cursor);
    for (let i = 0; i < panels.length; i++) {
      const panel = panels[i], label = labels[i];
      const visible = visibleFolds(projections, i, viewport);
      label.hidden = !visible;
      if (!visible) continue;
      if (!textures.has(i)) textures.set(i, renderer.upload(textureFor(panel, images)));
      renderer.paint(textures.get(i), panel.sourceWidth, 'wave', v =>
        travelRow(projections[Math.round(v * rows)], i, visible, v, weight()), 0);
      const span = middle.spans[i];
      const left = clamp((span.start - middle.camera) / viewport);
      const width = clamp((span.end - middle.camera) / viewport) - left;
      label.style.left = left * 100 + '%';
      label.style.width = width * 100 + '%';
      label.classList.toggle('active', active === i);
      label.hidden = width * cssWidth < 79;
    }
    const year = Math.round(yearAt(cursor));
    $('date').style.left = 'clamp(25px, ' + (100 * middle.marker / viewport) + '%, 100% - 25px)';
    $('date').textContent = year;
    $('years').value = year;
    $('zone').value = active;
    $('period').textContent = 'Edge pull · ' + range(panels[active]);
    $('earlier').disabled = cursor <= 0;
    $('later').disabled = cursor >= materialWidth;
    $('mass').textContent = $('weight').value + '%';
    $('spread').textContent = $('span').value + '%';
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
    const back = cursor === materialWidth || (cursor !== 0 && direction > 0);
    $('reverse').title = back ? 'Play backwards' : 'Play forwards';
    $('reverse').setAttribute('aria-label', $('reverse').title);
    $('reverse').querySelector('svg').style.transform = back ? '' : 'scaleX(-1)';
  }
  function play(on) {
    playing = on;
    transition = null;
    if (on) {
      if (cursor === 0 || cursor === materialWidth) direction = cursor === 0 ? 1 : -1;
      request();
    }
    controls();
  }
  function tick(now) {
    frame = 0;
    const dt = Math.max(0, Math.min(.065, (now - last) / 1000));
    last = now;
    if (playing) {
      cursor = bound(cursor + direction * dt * 335 * Number($('speed').value));
      if (cursor === (direction > 0 ? materialWidth : 0)) {
        direction *= -1;
        play($('loop').checked);
      }
    } else if (transition) {
      transition.t = clamp(transition.t + dt / transition.duration);
      const { from, to, t } = transition;
      cursor = from + (to - from) * t * t * (3 - 2 * t);
      if (t === 1) transition = null;
    }
    const moving = tension(zones, cursor, radius(), weight(), dt, reduced.matches);
    paint();
    controls();
    if (playing || transition || moving) request();
  }
  function seek(to, animate = false) {
    play(false);
    to = bound(to);
    const distance = Math.abs(to - cursor);
    if (animate && !reduced.matches && distance < 4200) {
      transition = { from: cursor, to, duration: .35 + distance / 3200, t: 0 };
    } else {
      cursor = to;
      if (distance > viewport * .32) tension(zones, cursor, radius(), weight(), 0, true);
    }
    request();
  }
  function resize() {
    cssWidth = canvas.clientWidth;
    viewport = Math.max(820, Math.min(1650, 1.5 * cssWidth + 305));
    canvas.style.aspectRatio = viewport / (height + 2 * margin);
    canvas.width = Math.round(cssWidth * Math.min(2.5, Math.max(1.6, devicePixelRatio)));
    canvas.height = Math.round(canvas.width * (height + 2 * margin) / viewport);
    tension(zones, cursor, radius(), weight(), 0, true);
    paint();
  }
  function reset() {
    cursor = materialAt(1830);
    direction = 1;
    $('weight').value = 70;
    $('span').value = 55;
    $('speed').value = '1';
    $('loop').checked = !reduced.matches;
    play(false);
    resize();
  }
  $('play').onclick = () => play(!playing);
  $('reverse').onclick = () => { direction *= -1; play(true); };
  $('zone').onchange = e => seek(focusAt(Number(e.target.value)), true);
  for (const [id, sign] of [['earlier', -1], ['later', 1]]) {
    $(id).onclick = () => {
      const index = panelAt(transition?.to ?? cursor) + sign;
      seek(index < 0 ? 0 : index >= panels.length ? materialWidth : focusAt(index), true);
    };
  }
  $('years').oninput = e => seek(materialAt(Number(e.target.value)));
  $('weight').oninput = $('span').oninput = request;
  $('reset').onclick = reset;
  canvas.onpointerdown = e => {
    if (e.button !== 0) return;
    play(false);
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, cursor };
  };
  canvas.onpointermove = e => {
    if (drag && canvas.hasPointerCapture(e.pointerId)) seek(drag.cursor + (drag.x - e.clientX) * viewport / canvas.clientWidth);
  };
  canvas.onlostpointercapture = () => { drag = null; };
  canvas.addEventListener('wheel', e => {
    if (e.ctrlKey || e.metaKey) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const next = bound(cursor + delta * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? viewport : 1) * viewport / canvas.clientWidth);
    if (next === cursor) return;
    e.preventDefault();
    seek(next);
  }, { passive: false });
  canvas.onkeydown = e => {
    const keys = { ArrowRight: cursor + 80, ArrowLeft: cursor - 80, Home: 0, End: materialWidth };
    if (e.key === ' ') play(!playing);
    else if (Object.hasOwn(keys, e.key)) seek(keys[e.key]);
    else return;
    e.preventDefault();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) play(false); });
  reduced.onchange = () => { if (reduced.matches) { play(false); $('loop').checked = false; request(); } };
  reset();
  $('status').hidden = true;
  new ResizeObserver(resize).observe(canvas);
}
await start().catch(error => { $('status').textContent = 'Unable to prepare the cloth. ' + error.message; });
