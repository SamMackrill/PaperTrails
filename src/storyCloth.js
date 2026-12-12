import { clamp, makeZones, project, projectedX, rows, tension, travelRow, visibleFolds } from './edgePull.js?v=edge-pull-1';
import { cameraForSpan, storyYearX } from './storyLayout.js?v=edge-pull-1';

const WEIGHT = .70;
const OPEN_SPAN = .55;
export const HEM = 8;

export function createCloth(layout) {
  const cells = layout.panels.map(panel => ({ ...panel, left: panel.sourceX, width: panel.sourceWidth }));
  return { zones: makeZones(layout.panels), flat: { cells, width: layout.materialWidth } };
}

// At fit, every zone has an exposed front. Grow a contiguous window of
// material around it, releasing the outer pleats without changing their order
// or resetting their springs. By 4x the entire cloth participates in the pull.
function reveal(zones, fraction, t) {
  if (t === 1) return zones;
  return zones.map(({ panel, folds }) => {
    const width = panel.sourceWidth * (fraction + (1 - fraction) * t);
    const left = Math.max(0, Math.min(panel.sourceWidth - width,
      panel.summaryX + (panel.summaryWidth - width) / 2));
    const right = left + width;
    return { panel, folds: folds.flatMap(fold => {
      const start = Math.max(left, fold.start);
      const length = Math.min(right, fold.start + fold.length) - start;
      return length > 1e-7 ? [{ ...fold, start, length }] : [];
    }) };
  });
}

// Project pointer targets through the same yarn samples as the artwork.
function sample(line, value, field) {
  let lo = 0, hi = line.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (line[mid].u < value) lo = mid;
    else hi = mid;
  }
  const a = line[lo], b = line[hi];
  const t = clamp((value - a.u) / (b.u - a.u || 1));
  return a[field] + t * (b[field] - a[field]);
}

export function clothFrame(cloth, year, bounds, viewport, progress, now, reduced) {
  const { flat, zones } = cloth;
  const cursor = storyYearX(year, flat);
  const startX = storyYearX(bounds.startYear, flat);
  const endX = storyYearX(bounds.endYear, flat);
  const dt = (now - (cloth.time ?? now)) / 1000;
  const snap = reduced || cloth.time == null || Math.abs(cursor - cloth.cursor) > viewport || progress === 1 || progress === 0;
  cloth.time = now;
  cloth.cursor = cursor;
  const t = clamp(progress / .4);
  // Let the last octave (16x to 32x) pull the outer edges completely flat.
  const stretch = Math.max(1 - t, clamp(5 * progress - 4));
  const moving = tension(zones, cursor, viewport * OPEN_SPAN / 2, WEIGHT, dt, snap, stretch);
  const exposed = reveal(zones, Math.min(1, viewport / flat.width), t);
  const poses = Array.from({ length: rows + 1 }, (_, j) => {
    const pose = project(exposed, cursor, viewport, j / rows);
    pose.camera = cameraForSpan(pose.camera + pose.marker, projectedX(pose.spans, startX),
      projectedX(pose.spans, endX), Math.max(0, pose.end - viewport), viewport);
    return pose;
  });
  const lines = poses.map(() => []);
  const fragments = [];
  let width = 0;
  for (const [i, { panel }] of zones.entries()) {
    const visible = visibleFolds(poses, i, viewport);
    if (!visible) continue;
    const { pieces } = poses[0].spans[i];
    const start = pieces[visible.first].fold.start, last = pieces[visible.last].fold;
    const length = last.start + last.length - start;
    fragments.push({ panel, sourceX: panel.sourceX + start, left: width, width: length });
    poses.forEach((pose, j) => {
      const line = travelRow(pose, i, visible, j / rows, WEIGHT);
      const target = lines[j];
      if (target.length) target.pop();
      for (const point of line) {
        point.u += width - start;
        // Keep the scientific borders inside the lane's existing 8px gutters.
        point.y = (HEM - .5) * Math.tanh(point.y / 13);
        target.push(point);
      }
    });
    width += length;
  }
  // 16-bit triangle indices bound a single mesh. Very wide displays can
  // expose more than 60 pleats at once.
  const stride = Math.ceil(lines[0].length / Math.floor(65535 / (rows + 1)));
  const mesh = stride > 1 ? lines.map(line => line.filter((_, i) => i % stride === 0 || i === line.length - 1)) : lines;
  return {
    fragments, moving, width, mesh, camera: poses[rows / 2].camera,
    screenX: (u, row = rows / 2) => sample(mesh[row], u, 'x'),
    screenY: (u, row) => sample(mesh[row], u, 'y')
  };
}
