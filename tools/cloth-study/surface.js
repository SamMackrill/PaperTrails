import { allocatePleatCascade } from '../../src/clothDynamics.js';
import { steps, clamp, exposure, profile, fluteBend, response, advance, springState } from '../../src/edgePull.js?v=edge-pull-1';
export { clamp, exposure, advance, springState };
const boxBend = profile(true);

function extensions(panel, p, mode, v) {
  const left = panel.summaryX;
  const right = panel.sourceWidth - panel.summaryWidth - left;
  if (mode === 'wave') {
    // Lay out the intervals from the pulling hand across the entire panel.
    // The reserved fifth of every flute keeps even the tightest turn rounded.
    const lengths = [right / 3, right / 3, right / 3, left / 3, left / 3, left / 3];
    const open = allocatePleatCascade(lengths, p * (right + left), .95);
    const ratios = open.map((w, i) => exposure(w / lengths[i]));
    return [ratios.slice(3), ratios.slice(0, 3).reverse()];
  }
  // Adjacent folds trade slack as the lower edge fans out. The biases
  // sum to zero on each side, keeping both end positions fixed.
  const fan = v - .5;
  const biases = mode === 'box' ? [[.83, -.83], [.95, -.95]] : [
    [-.42 + .6 * fan, .64 - .35 * fan, -.22 - .25 * fan],
    [.18 - .6 * fan, -.55 + .18 * fan, .37 + .42 * fan]
  ];
  return biases.map(wing => wing.map(bias => exposure(p + bias * p * (1 - p))));
}

export function section(panel, mode, state, v, weight) {
  const { p, velocity } = response(state, v);
  const width = panel.sourceWidth, centre = panel.summaryX + panel.summaryWidth / 2;
  const slack = 1 - p;
  const box = mode === 'box';
  const ratios = extensions(panel, p, mode, v);
  const count = ratios[0].length;
  const offset = panel.summaryX * (ratios[0].reduce((a, b) => a + b, 0) / count - exposure(p));

  function wing(side) {
    const start = centre + side * panel.summaryWidth / 2;
    const length = (side < 0 ? start : width - start) / count;
    const dx = length / steps;
    const points = [];
    let x = start + offset, depth = 0;
    for (let fold = 0; fold < count; fold++) {
      const ratio = ratios[side < 0 ? 0 : 1][fold];
      const angles = (box ? boxBend : fluteBend)(ratio);
      const end = x + side * length * ratio;
      for (let j = 0; j < steps; j++) {
        const angle = angles[j];
        const u = start + side * (fold * length + j * dx);
        points.push({ u, x, depth });
        x += side * dx * Math.cos(angle);
        depth += dx * Math.sin(angle);
      }
      x = end; // eliminate accumulated interpolation error
    }
    points.push({ u: side < 0 ? 0 : width, x, depth });
    return points;
  }
  const left = wing(-1).reverse(), right = wing(1);
  const line = [...left];
  for (let j = 1; j < 24; j++) {
    const u = panel.summaryX + panel.summaryWidth * j / 24;
    line.push({ u, x: u + offset, depth: 0 });
  }
  line.push(...right);
  for (const point of line) {
    const s = point.u / width;
    const bow = 4 * s * (1 - s);
    const sag = (box ? 11 : mode === 'wave' ? 32 : 24) * weight * slack;
    // Hanging between the outer corners. A slightly elevated eye reveals
    // the depth in the selvage. Front and back rows share one material UV.
    point.y = bow * (sag * (.7 + .45 * v) + velocity * weight * 7 * v) - sag * .32
      - point.depth * (box ? .052 : .21)
      + weight * slack * (v - .5) * 4 * Math.sin(7 * Math.PI * s);
  }
  return line;
}
