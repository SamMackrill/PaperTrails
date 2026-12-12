import { layoutStory, storyYearX } from '../../src/storyLayout.js?v=edge-pull-1';
import { makeZones as layoutZones, tension, project, travelRow, visibleFolds } from '../../src/edgePull.js?v=edge-pull-1';
export { tension, project, travelRow, visibleFolds };
export function makeZones() { return layoutZones(panels); }

export const { panels, materialWidth } = layoutStory([], 960, 201);
const flat = { cells: panels.map(p => ({ ...p, left: p.sourceX, width: p.sourceWidth })) };
export const materialAt = year => storyYearX(year, flat);
export const panelAt = x => panels.findIndex(p => x < p.sourceX + p.sourceWidth || p === panels.at(-1));
export const focusAt = i => panels[i].sourceX + panels[i].sourceWidth * panels[i].focus;

export function yearAt(x) {
  let lo = panels[0].from, hi = panels.at(-1).to;
  for (let i = 0; i < 26; i++) {
    const mid = (lo + hi) / 2;
    if (materialAt(mid) < x) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
