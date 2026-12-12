import test from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../src/config.js';
import { createCloth, clothFrame, HEM } from '../src/storyCloth.js';
import { layoutStory, storyCamera } from '../src/storyLayout.js';
import { rows } from '../src/edgePull.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
const bounds = progress => {
  const half = config.YEAR_SPAN / (2 * config.MAX_SCALE ** progress);
  return { startYear: config.START_YEAR + half, endYear: config.END_YEAR - half };
};

for (const viewport of [390, 1126, 2560]) {
  const layout = layoutStory([], viewport, 152);
  test(`Edge pull keeps all fronts at fit and returns to the native camera at 32× (${viewport}px)`, () => {
    const cloth = createCloth(layout);
    const fit = clothFrame(cloth, bounds(0).startYear, bounds(0), viewport, 0, 0, false);
    assert.equal(fit.fragments.length, layout.panels.length);
    near(fit.width, viewport);
    for (const year of [1600, 1682, 1830, 1935]) {
      const flat = clothFrame(cloth, year, bounds(1), viewport, 1, 16, false);
      assert.equal(flat.moving, false);
      near(flat.camera, storyCamera(year, cloth.flat, viewport, bounds(1)));
      for (const point of flat.mesh[rows / 2]) {
        near(point.y, 0);
        near(point.depth, 0);
        near(point.x, flat.fragments[0].sourceX + point.u - flat.camera);
      }
    }
  });

  test(`Edge pull moves away from both limits immediately and covers the viewport (${viewport}px)`, () => {
    const cloth = createCloth(layout);
    for (const p of [.05, .25, .4, .6, .85]) {
      const range = bounds(p);
      const { startYear, endYear } = range;
      const step = (endYear - startYear) / 1000;
      const cameras = [startYear, startYear + step, endYear - step, endYear].map(year => {
        const frame = clothFrame(cloth, year, range, viewport, p, 10, true);
        for (const line of frame.mesh) {
          assert.ok(line[0].x < 1e-6);
          assert.ok(line.at(-1).x >= viewport - 1e-6);
          assert.equal(line.length, frame.mesh[0].length);
        }
        return frame.camera;
      });
      near(cameras[0], 0);
      assert.ok(cameras[1] > cameras[0]);
      assert.ok(cameras[3] > cameras[2]);
    }
  });
}

test('the moving cloth projects hit positions on the woven surface and honours reduced motion', () => {
  const cloth = createCloth(layoutStory([], 1000, 152));
  const frameAt = (year, now, reduced) => clothFrame(cloth, year, bounds(.6), 1000, .6, now, reduced);
  frameAt(1830, 0, false);
  const moving = frameAt(1835, 16, false);
  assert.ok(moving.moving);
  assert.ok(moving.mesh[0].some(point => point.depth > 5));
  for (const i of [0, rows / 2, rows]) {
    for (const point of moving.mesh[i]) {
      near(moving.screenX(point.u, i), point.x);
      near(moving.screenY(point.u, i), point.y);
      assert.ok(Math.abs(point.y) < HEM);
    }
  }
  assert.equal(frameAt(1832, 32, true).moving, false);
});
