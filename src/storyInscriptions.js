import { layoutContextLabels } from './contextLabels.js?v=pass2-latin-retries-v1';
import { contextHeading } from './contextHeadings.js?v=pass2-tapestry-refresh-v1';
import { planInscription, planNarrowerInscription, INSCRIPTION_LINE_HEIGHT } from './stitchedInscriptions.js?v=pass2-latin-retries-v1';

const SCALE = .78;
const prominent = new Set(['event-20', 'event-18', 'event-08', 'event-09', 'event-17']);

export const inscriptionText = event => event.inscription || contextHeading(event, 'tapestry').title;

function label(event, subject, inscription) {
  // The shared label layout adds a 4px inset to its preferred start.
  const start = subject.sourceX + (subject.sourceWidth - inscription.width) / 2 - 4;
  return { event, subject, inscription, start, end: subject.sourceX + subject.sourceWidth,
    width: inscription.width, lines: inscription.lines.length,
    priority: event.itemKey || prominent.has(event.id) ? 2 : 1 };
}

// Resolve collisions on the entire unrolled drawing. The camera and the
// current set of exposed pleats must never affect the stitches or their row.
export function layoutStoryInscriptions({ panels, records }) {
  const result = new Map();
  for (const panel of panels) {
    const left = panel.sourceX, right = left + panel.sourceWidth;
    const available = Math.floor(panel.sourceWidth - 8);
    const labels = [];
    for (const { event, subjects } of records) {
      // Recurring scenes get their own inscription. Within a single scene
      // (e.g. telegraph wires on both sides of the aurora), use the wider motif.
      const subject = subjects.filter(s => s.panel === panel.id).sort((a, b) => b.sourceWidth - a.sourceWidth)[0];
      if (!subject) continue;
      const inscription = planInscription(inscriptionText(event), available, SCALE);
      if (inscription) labels.push(label(event, subject, inscription));
    }
    const placed = layoutContextLabels(labels, left, right, 2);
    const used = new Set(placed.map(item => item.subject));
    const retries = [];
    for (const { event, subject, inscription } of labels) {
      if (used.has(subject)) continue;
      const narrow = planNarrowerInscription(inscription.text, available, inscription.width, SCALE);
      if (narrow) retries.push(label(event, subject, narrow));
    }
    placed.push(...layoutContextLabels(retries, left, right, 2, placed));
    result.set(panel.id, placed.map(({ left, row, inscription }) => ({
      sourceX: left, top: 2 + row * INSCRIPTION_LINE_HEIGHT * SCALE, inscription
    })));
  }
  return result;
}

// A fragment can start or finish inside a letter. Cut the glyph bitmap at
// exactly the same source pixels as the wool, before the mesh bends the sheet.
export function paintStoryInscriptions(ink, labels, fragment, artTop, bitmapFor) {
  for (const { sourceX, top, inscription } of labels) {
    const start = Math.max(sourceX, fragment.sourceX);
    const end = Math.min(sourceX + inscription.width, fragment.sourceX + fragment.width);
    if (end <= start) continue;
    const bitmap = bitmapFor(inscription);
    const scale = bitmap.width / inscription.width;
    ink.drawImage(bitmap, (start - sourceX) * scale, 0, (end - start) * scale, bitmap.height,
      fragment.left + start - fragment.sourceX, artTop + top, end - start, inscription.height);
  }
}
