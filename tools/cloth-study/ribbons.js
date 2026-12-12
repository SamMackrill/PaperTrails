import { scientificBorderRows } from '../../src/scientificBorders.js';
import { BOUNDARY_DIVIDER_ATLAS } from '../../src/tapestryBoundaries.js';
import { panels } from './travel.js';

export function ribbons(panel, side) {
  const rows = scientificBorderRows(panel.id, side);
  return panel.sourceWidth < 1400 ? [rows[0]] : [rows[0], rows[2]];
}

export function timelineFiles() {
  const files = new Set([BOUNDARY_DIVIDER_ATLAS]);
  for (const panel of panels) {
    files.add(panel.atlas.file);
    for (const side of ['top', 'bottom']) {
      for (const row of ribbons(panel, side)) files.add(row.atlas.file);
    }
  }
  return files;
}
