import { section } from './surface.js';
import { meshRenderer as makeMesh } from '../../src/clothMesh.js?v=edge-pull-1';
export function meshRenderer(canvas) { return makeMesh(canvas, height, margin); }
import { foldStory, exposedStory } from '../../src/storyLayout.js?v=edge-pull-1';
import { analyzeClothFolds } from '../../src/clothDynamics.js';

export const height = 270;
export const margin = 38;

// Original occlusion and cascade, restricted to one panel.
// Approximate the production lip lighting over the precomposited study swatch.
export function current(canvas, texture, panel, opening) {
  const { sourceWidth: width, summaryWidth } = panel;
  const pose = foldStory({ panels: [panel], materialWidth: width }, summaryWidth, 32 ** opening);
  const pieces = exposedStory(pose);
  const ctx = canvas.getContext('2d');
  const scale = canvas.width / (width + 2 * margin);
  ctx.resetTransform();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, scale * (margin + panel.summaryX * (1 - opening)), scale * margin);
  for (const piece of pieces) {
    ctx.drawImage(texture, piece.sourceX * texture.width / width, 0,
      piece.width * texture.width / width, texture.height, piece.left, 0, piece.width + .25, height);
  }
  for (const fold of analyzeClothFolds(pieces)) {
    const sign = fold.upperSide === 'left' ? 1 : -1;
    for (const [distance, color] of [[sign * fold.shadowWidth, '55,30,9'], [-sign * fold.crestWidth, '255,253,214']]) {
      const gradient = ctx.createLinearGradient(fold.x, 0, fold.x + distance, 0);
      gradient.addColorStop(0, 'rgba(' + color + ',' + .34 * fold.depth + ')');
      gradient.addColorStop(1, 'rgba(' + color + ',0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(fold.x, 0, distance, height);
    }
  }
}

// Depth testing hides the returning fabric behind each lip. Both selvedges
// and the embroidery travel on a single textured mesh.
export function makeRenderer(canvas, texture, panel) {
  const renderer = meshRenderer(canvas);
  const cloth = renderer.upload(texture);
  return (mode, state, weight) => {
    renderer.begin(panel.sourceWidth + 2 * margin);
    return renderer.paint(cloth, panel.sourceWidth, mode, v => section(panel, mode, state, v, weight));
  };
}
