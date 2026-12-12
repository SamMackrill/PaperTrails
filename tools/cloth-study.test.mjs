import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutStory } from '../src/storyLayout.js';
import { advance, exposure, section, springState } from './cloth-study/surface.js';
import { makeZones, materialAt, materialWidth, panelAt, panels, playbackLoop, project, tension,
  travelRow, visibleFolds, yearAt } from './cloth-study/travel.js';

const panel = layoutStory([], 960, 201).panels[0];
const near = (a, b, tol = 1e-7) => assert.ok(Math.abs(a - b) < tol, `${a} != ${b}`);

test('timeline playback counts paint time, coalesces requests and excludes idle time', () => {
  const frames = [], elapsed = [];
  let now = 0;
  const request = playbackLoop(dt => {
    elapsed.push(dt);
    now += 12; // Paint and refresh controls before scheduling the next frame.
    if (elapsed.length === 1) request(); // Playback reversing at an endpoint.
    return elapsed.length < 3;
  }, { performance: { now: () => now }, requestAnimationFrame: tick => frames.push(tick) });
  request();
  request();
  for (now of [16, 32, 48]) {
    assert.equal(frames.length, 1);
    frames.shift()(now);
  }
  assert.equal(frames.length, 0);
  now = 2000;
  request();
  frames.shift()(2008);
  assert.deepEqual(elapsed, [.016, .016, .016, .008]);
});

test('timeline scrubbing uses the story camera anchors in both directions', () => {
  panels.forEach((p, i) => {
    near(materialAt(p.from), p.sourceX);
    assert.equal(panelAt(p.sourceX), i);
    for (const [year, u] of p.cameraAnchors) near(materialAt(year), p.sourceX + u * p.sourceWidth);
  });
  for (let year = panels[0].from; year <= panels.at(-1).to; year++) {
    near(yearAt(materialAt(year)), year, .00001);
  }
});

test('travelling folds share a closed mesh at every zone boundary and pin both ends', () => {
  const zones = makeZones();
  for (const cursor of [...panels.map(p => p.sourceX), materialWidth]) {
    tension(zones, cursor, 420, .7, 0, true);
    for (const width of [820, 1650]) {
      const poses = [0, .5, 1].map(v => project(zones, cursor, width, v));
      const { marker, camera, spans, end } = poses[0];
      if (cursor === 0) near(marker, 0);
      if (cursor === materialWidth) near(marker, width);
      assert.ok(camera >= 0 && camera + width <= end + 1e-7);
      let prev;
      spans.forEach((span, i) => {
        const visible = visibleFolds(poses, i, width);
        if (!visible) return;
        const line = travelRow(poses[0], i, visible, 0, .7);
        if (prev) {
          near(prev.x, line[0].x);
          near(prev.y, line[0].y);
          near(prev.depth, line[0].depth);
        } else assert.ok(line[0].x <= 1e-6);
        prev = line.at(-1);
        for (let k = 1; k < line.length; k++) {
          assert.ok(line[k].u > line[k - 1].u && line[k].x > line[k - 1].x);
        }
      });
      assert.ok(prev.x >= width - 1e-6);
    }
  }
});

test('moving the focus releases approaching folds, then settles reversibly without changing row topology', () => {
  const zones = makeZones();
  const start = materialAt(1830);
  tension(zones, start, 390, .7, 0, true);
  const before = project(zones, start, 1300, .5);
  const width = (pose, i) => pose.spans[i].end - pose.spans[i].start;
  for (let n = 0; n < 60; n++) {
    const x = start + n * 12;
    tension(zones, x, 390, .7, 1 / 60);
    const poses = [0, 1].map(v => project(zones, x, 1300, v));
    const visible = visibleFolds(poses, 7, 1300);
    const lines = poses.map((pose, v) => travelRow(pose, 7, visible, v, .7));
    assert.equal(lines[0].length, lines[1].length);
    assert.ok(lines.every(line => line.every(p => Number.isFinite(p.x + p.y + p.depth))));
  }
  const after = project(zones, start + 708, 1300, .5);
  assert.ok(width(after, 6) < width(before, 6));
  assert.ok(width(after, 7) > width(before, 7));
  for (let n = 0; n < 120; n++) tension(zones, start, 390, .7, 1 / 60);
  assert.deepEqual(project(zones, start, 1300, .5), before);
});

for (const mode of ['box', 'soft', 'wave']) {
  test(`${mode} keeps the yarn length, edge positions and continuous texture`, () => {
    for (let n = 0; n <= 40; n++) {
      const p = n / 40;
      for (const v of [0, .5, 1]) {
        const line = section(panel, mode, springState(p), v, 1);
        near(line[0].u, 0);
        near(line.at(-1).u, panel.sourceWidth);
        near(line[0].x, panel.summaryX * (1 - exposure(p)));
        near(line.at(-1).x - line[0].x,
          panel.summaryWidth + exposure(p) * (panel.sourceWidth - panel.summaryWidth));
        let length = 0;
        for (let j = 1; j < line.length; j++) {
          const prev = line[j - 1], point = line[j];
          assert.ok(prev.u < point.u);
          length += Math.hypot(point.x - prev.x, point.depth - prev.depth);
        }
        near(length, panel.sourceWidth, .002);
        if (p === 1) {
          for (const point of line) {
            near(point.u, point.x);
            near(point.depth, 0);
            near(point.y, 0);
          }
        }
      }
    }
  });

  test(`${mode} allows hem lag and settles after interruption at different frame rates`, () => {
    for (const fps of [15, 60, 120]) {
      for (const weight of [0, 1]) {
        const state = springState(0);
        advance(state, 1, 1 / 60, mode, weight);
        assert.ok(state[0].p > state.at(-1).p);
        for (let i = 0; i < 2 * fps; i++) {
          advance(state, i < fps / 4 ? 1 : .32, 1 / fps, mode, weight);
        }
        for (const point of state) {
          near(point.p, .32, .0001);
          near(point.v, 0, .0001);
        }
      }
    }
  });
}

test('only box pleats turn back on themselves, and the travelling pull frees the right side first', () => {
  const line = mode => section(panel, mode, springState(.5), .5, .65);
  const returns = mode => line(mode).some((point, i, points) => i && point.x < points[i - 1].x);
  assert.equal(returns('box'), true);
  assert.equal(returns('soft'), false);
  assert.equal(returns('wave'), false);
  const edge = line('wave');
  const depth = points => Math.max(...points.map(point => point.depth));
  assert.ok(depth(edge.slice(0, 64)) > 40);
  near(depth(edge.slice(-64)), 0);
});
