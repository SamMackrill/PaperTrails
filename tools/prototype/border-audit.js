import { layoutStory } from '../../src/storyLayout.js';
import { layoutScientificBorder, exposedScientificBorder } from '../../src/scientificBorders.js';
import { drawAlignedBorderSlice, drawBorderThreads } from '../../src/tapestryBoundaries.js';

// Exercise all 47 joins per edge, including those normally concealed behind a
// fold. A contact sheet makes it possible to inspect the same pixels by eye.
export async function auditBorderJoins(artHeight, format) {
  const strips = layoutScientificBorder(layoutStory([], 1126, artHeight));
  const images = new Map();
  await Promise.all([...new Set(strips.map(b => b.file))].map(async file => {
    const image = new Image();
    image.src = file.replace(/\.webp$/, '.' + format);
    await image.decode();
    images.set(file, image);
  }));
  const canvas = document.createElement('canvas');
  canvas.width = 8 * 184;
  const rowHeight = Math.ceil(Math.max(...strips.map(b => b.height))) + 24;
  canvas.height = 12 * rowHeight;
  const ink = canvas.getContext('2d', { willReadFrequently: true });
  ink.fillStyle = '#241d15';
  ink.fillRect(0, 0, canvas.width, canvas.height);
  const gaps = [];
  let joins = 0;
  for (const [i, strip] of strips.entries()) {
    const x = (i % 8) * 184 + 2, y = Math.floor(i / 8) * rowHeight + 16;
    if (strip.sourceX === 0) {
      ink.fillStyle = '#e8c49a';
      ink.font = 'bold 14px sans-serif';
      ink.fillText(strip.side === 'top' ? 'Upper border' : 'Lower border', x + 8, y + 8);
      continue;
    }
    joins++;
    ink.save();
    ink.translate(x, y);
    ink.fillStyle = '#eee';
    ink.font = '11px monospace';
    ink.fillText(strip.id, 0, -3);
    ink.fillStyle = '#e8dec8';
    ink.fillRect(0, 0, 180, strip.height);
    const fragment = { left: 0, sourceX: strip.sourceX - 90, width: 180 };
    for (const b of exposedScientificBorder(strips, fragment)) {
      if (b.side === strip.side) drawAlignedBorderSlice(ink, images.get(b.file), b, 0);
    }
    drawBorderThreads(ink, fragment, 0, strip.height);
    ink.restore();

    // The last antialiased row may straddle a fractional canvas coordinate.
    const pixels = ink.getImageData(x, y, 180, Math.ceil(strip.height));
    for (const row of [0, pixels.height - 4]) {
      for (let col = 0; col < pixels.width; col++) {
        let red = 0;
        for (let dy = 0; dy < 4; dy++) {
          const p = ((row + dy) * pixels.width + col) * 4;
          red = Math.max(red, pixels.data[p] - pixels.data[p + 1]);
        }
        if (red < 22) {
          gaps.push({ strip: strip.id, row, col });
          break;
        }
      }
    }
  }
  return { joins, gaps, sheet: canvas.toDataURL().split(',')[1] };
}
