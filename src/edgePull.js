// Orthographic ribbon, in the same material coordinates as the story panel.
// Each horizontal yarn is an inextensible chain. Solve for the bend which
// consumes its slack, rather than scaling the picture to the requested width.
export const steps = 64;
export const rows = 16;
export const clamp = x => Math.max(0, Math.min(1, x));
export const exposure = progress => .2 + .8 * progress;

// Tabulate inverse projected length vs. bend angle once per fold profile.
// A box pleat turns back behind its lip. Round flutes alternate curvature.
export function profile(box) {
  const shape = Array.from({ length: steps }, (_, i) => {
    const t = (i + .5) / steps;
    if (box) return clamp(Math.min((t - .035) / .18, (.795 - t) / .18));
    return Math.tanh(3.5 * Math.sin(t * 2 * Math.PI));
  });
  const table = Array.from({ length: 513 }, (_, i) => {
    const angle = i / 512 * (box ? Math.PI : Math.PI / 2);
    return { angle, width: shape.reduce((sum, f) => sum + Math.cos(angle * f), 0) / steps };
  });
  return width => {
    let a = 0, b = table.length - 1;
    while (b - a > 1) {
      const mid = (a + b) >> 1;
      if (table[mid].width > width) a = mid;
      else b = mid;
    }
    const lo = table[a], hi = table[b];
    const fraction = clamp((lo.width - width) / (lo.width - hi.width));
    const angle = Math.sqrt(lo.angle ** 2 + fraction * (hi.angle ** 2 - lo.angle ** 2));
    return shape.map(f => angle * f);
  };
}
export const fluteBend = profile(false);

// Explicit substeps keep the damped response stable after a slow frame.
// Each strip of the free hem follows the one above it.
export function advance(state, pull, dt, mode, weight) {
  if (dt <= 0) return;
  const count = Math.ceil(Math.min(dt, .08) * 240);
  const h = Math.min(dt, .08) / count;
  const frequency = (mode === 'box' ? 54 : mode === 'soft' ? 39 : 30) / (.65 + .7 * weight);
  const damping = mode === 'wave' ? .54 : .85;
  for (let n = 0; n < count; n++) {
    let target = pull;
    for (const point of state) {
      const acceleration = (target - point.p) * frequency ** 2 - 2 * damping * frequency * point.v;
      point.v += acceleration * h;
      point.p += point.v * h;
      target = point.p;
    }
  }
}

export function springState(p) {
  return Array.from({ length: 4 }, () => ({ p, v: 0 }));
}

export function response(state, v) {
  const phase = v * (state.length - 1);
  const i = Math.min(state.length - 2, Math.floor(phase));
  // Limit shear during instant jumps of the scrubber.
  const lag = state[i].p + (state[i + 1].p - state[i].p) * (phase - i) - state[0].p;
  const p = clamp(state[0].p + .09 * Math.tanh(lag / .09));
  const velocity = Math.tanh(state[i].v + (state[i + 1].v - state[i].v) * (phase - i));
  return { p, velocity };
}

// Keep the exposed front of each zone intact. The wings share the same
// rounded Edge pull profile, with extra pleats for the wider scenes.
export function makeZones(panels) {
  return panels.map(panel => {
    const folds = [];
    function wing(a, b) {
      if (b - a < 1e-6) return;
      const count = Math.max(1, Math.round((b - a) / 154));
      const step = (b - a) / count;
      // Fixed irregular spacing follows the yarn through every reversal.
      const edge = i => i === count ? b : a + step * (i + .10 * Math.sin(2.4 * i));
      for (let i = 0; i < count; i++) {
        const start = edge(i), length = edge(i + 1) - start;
        folds.push({ start, length, centre: panel.sourceX + start + length / 2, state: springState(0) });
      }
    }
    wing(0, panel.summaryX);
    folds.push({ start: panel.summaryX, length: panel.summaryWidth, front: true });
    wing(panel.summaryX + panel.summaryWidth, panel.sourceWidth);
    return { panel, folds };
  });
}

// One travelling region of tension. Entering flutes release in order from
// the nearer edge. The same material closes in reverse on leaving the region.
export function tension(zones, cursor, radius, weight, dt, snap = false, stretch = 0) {
  let moving = false;
  for (const { folds } of zones) {
    for (const fold of folds) {
      if (fold.front) continue;
      const t = clamp((Math.abs(cursor - fold.centre) / radius - .46) / 1.12);
      // Leave the distant pleats partly open so a row of stacked folds
      // still shows the embroidered figures passing through it.
      const goal = 1 - .81 * (1 - stretch) * t * t * (3 - 2 * t);
      if (!snap) advance(fold.state, goal, dt, 'wave', weight);
      if (!snap && fold.state.some(s => Math.abs(s.p - goal) + Math.abs(s.v) > .0001)) {
        moving = true;
      } else {
        for (const s of fold.state) { s.p = goal; s.v = 0; }
      }
    }
  }
  return moving;
}

// Project each horizontal yarn once across all zones. A shared camera and
// shared end coordinates keep joins closed while the lower hem catches up.
export function project(zones, cursor, viewport, v) {
  let end = 0;
  const spans = zones.map(({ panel, folds }) => {
    const start = end;
    const pieces = folds.map(fold => {
      const { p, velocity } = fold.front ? { p: 1, velocity: 0 } : response(fold.state, v);
      const ratio = exposure(p);
      const from = end;
      end += fold.length * ratio;
      return { fold, ratio, velocity, from };
    });
    return { start, end, pieces, panel };
  });
  const pin = projectedX(spans, cursor);
  const camera = Math.max(0, Math.min(end - viewport, pin - viewport / 2));
  return { spans, camera, marker: pin - camera, end };
}

// At overview each panel exposes only a window around its front. Map
// editorial anchor fractions into that window before projecting each fold.
export function projectedX(spans, cursor) {
  const { panel, pieces } = spans.find(s => cursor <= s.panel.sourceX + s.panel.sourceWidth) ?? spans.at(-1);
  const start = pieces[0].fold.start;
  const last = pieces.at(-1).fold;
  const fraction = clamp((cursor - panel.sourceX) / panel.sourceWidth);
  const u = start + fraction * (last.start + last.length - start);
  const piece = pieces.find(({ fold }) => u <= fold.start + fold.length) ?? pieces.at(-1);
  return piece.from + piece.ratio * (u - piece.fold.start);
}

// Skip offscreen pleats, but always include their full projected lengths
// above. A gently bowed fabric ground carries through adjacent fold lips.
export function travelRow(projection, index, visible, v, weight) {
  const { camera, spans } = projection;
  const { panel, pieces, start, end } = spans[index];
  const firstU = pieces[0].fold.start;
  const last = pieces.at(-1).fold;
  const span = last.start + last.length - firstU;
  const slack = 1 - (end - start) / span;
  const line = [];
  function point(u, x, depth, velocity) {
    const s = (u - firstU) / span, bow = 4 * s * (1 - s);
    const y = weight * bow * (slack * (17 + 10 * v) + 6 * v * velocity) - .21 * depth;
    line.push({ x: x - camera, y, depth, u });
  }
  for (let i = visible.first; i <= visible.last; i++) {
    const { fold, ratio, velocity, from } = pieces[i];
    const { length, start: u } = fold;
    const angles = ratio === 1 ? null : fluteBend(ratio);
    const n = fold.front ? 8 : steps, ds = length / n;
    let x = from, z = 0;
    for (let j = 0; j < n; j++) {
      const a = angles ? angles[j] : 0;
      point(u + j * ds, x, z, velocity * Math.sin(Math.PI * j / n));
      x += ds * Math.cos(a);
      z += ds * Math.sin(a);
    }
    if (i === visible.last) point(u + length, from + length * ratio, 0, 0);
  }
  return line;
}

// All rows of a mesh need identical topology even when the hem lags a fold.
export function visibleFolds(projections, index, viewport) {
  let first = Infinity, last = -1;
  for (const { spans, camera } of projections) {
    const span = spans[index];
    if (span.end < camera || span.start > camera + viewport) continue;
    span.pieces.forEach(({ from, fold, ratio }, i) => {
      if (from + fold.length * ratio >= camera && from <= camera + viewport) {
        first = Math.min(first, i);
        last = Math.max(last, i);
      }
    });
  }
  return last < 0 ? null : { first, last };
}
