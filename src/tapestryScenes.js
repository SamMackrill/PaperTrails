// Each panorama contains five symbolic facets of a database event. These are
// descriptive illustration captions, not separately dated historical events.
export const originalTapestryAtlases = [
  { file: 'images/tapestry/early-panorama.webp', width: 1586, height: 992, rows: [
    [0, 156, [0, 356, 670, 910, 1174, 1586]],
    [161, 291, [0, 304, 566, 956, 1254, 1586]],
    [299, 417, [0, 310, 594, 960, 1260, 1586]],
    [427, 548, [0, 305, 584, 906, 1190, 1586]],
    [565, 681, [0, 317, 610, 881, 1210, 1586]],
    [696, 804, [0, 322, 555, 901, 1230, 1586]],
    [819, 957, [0, 311, 631, 915, 1227, 1586]]
  ] },
  { file: 'images/tapestry/revolutions-panorama-v2.webp', width: 1586, height: 992, rows: [
    [0, 144, [0, 321, 562, 793, 1144, 1586]],
    [153, 286, [0, 349, 640, 914, 1267, 1586]],
    [298, 422, [0, 302, 629, 941, 1255, 1586]],
    [434, 565, [0, 355, 611, 901, 1280, 1586]],
    [576, 700, [0, 327, 614, 939, 1245, 1586]],
    [711, 826, [0, 365, 640, 947, 1259, 1586]],
    [841, 979, [0, 350, 646, 1003, 1220, 1586]]
  ] },
  { file: 'images/tapestry/modern-panorama.webp', width: 1586, height: 992, rows: [
    [0, 167, [0, 397, 689, 998, 1281, 1586]],
    [178, 303, [0, 389, 584, 944, 1114, 1586]],
    [315, 440, [0, 377, 565, 962, 1221, 1586]],
    [453, 565, [0, 359, 675, 943, 1228, 1586]],
    [576, 693, [0, 366, 652, 946, 1240, 1586]],
    [707, 825, [0, 337, 649, 947, 1234, 1586]],
    [837, 971, [0, 291, 597, 925, 1275, 1586]]
  ] }
];

// Landscape B: measured strip boundaries, original generated PNGs unchanged.
export const tapestryAtlases = [
  { file: 'images/tapestry/landscape-b-early.png', width: 1855, height: 848,
    bounds: [[0,128],[131,261],[265,390],[393,506],[509,618],[621,726],[730,848]] },
  { file: 'images/tapestry/landscape-b-revolutions.png', width: 1774, height: 887,
    bounds: [[0,122],[124,251],[254,386],[389,516],[519,647],[651,757],[761,887]] },
  { file: 'images/tapestry/landscape-b-modern.png', width: 2172, height: 724,
    bounds: [[0,123],[126,240],[242,358],[361,473],[475,589],[591,658],[659,724]] }
].map(atlas => ({ ...atlas, rows: atlas.bounds.map(([top, bottom]) =>
  [top, bottom, Array.from({ length: 6 }, (_, index) => index * atlas.width / 5)]) }));

const entries = [
  ['The Renaissance', ['Scholars and manuscripts', 'Humanist discussion', 'An artist at work', 'Classical sculpture', 'Books circulating among readers']],
  ['Fall of Constantinople', ['Cannon before the city walls', 'The Ottoman gun crews', 'Defenders and Byzantine towers', 'Ships on the Bosphorus', 'The captured city and its trade']],
  ['Early Columbian Exchange', ['An Atlantic crossing', 'Crops moving between continents', 'Horses and livestock', 'People meeting across continents', 'Illness and its human consequences']],
  ['Protestant Reformation', ['A reformer and the printing press', 'Setting movable type', 'Printing and drying pamphlets', 'Readers discussing religious texts', 'Divided religious communities']],
  ['The Little Ice Age', ['A village in snow', 'Crossing a frozen river', 'Skaters and sledges', 'Farming in the cold', 'Gathering fuel for winter']],
  ["Thirty Years' War", ['Pikemen on campaign', 'Musketeers in the field', 'Artillery and supplies', 'A damaged village and its people', 'Life in a military camp']],
  ['English Civil War', ['Royalists and Parliamentarians', 'Cavalry in the field', 'Pikes and muskets', 'A fortified town', 'Civilians and political debate']],
  ['Major European Famine', ['An empty grain basket', 'A failed harvest', 'A family sharing scarce food', 'A meagre crop', 'A community bread table']],
  ['War of the Spanish Succession', ['Soldiers and a disputed crown', 'Couriers and royal standards', 'Marching infantry', 'Cavalry and artillery', 'The campaign map and supplies']],
  ['Great Frost of 1709', ['Frozen trees and winter hardship', 'Boats trapped in ice', 'A snowbound village', 'Frozen fields', 'Shelter and shared food']],
  ["The Seven Years' War", ['Troops on campaign', 'Officers and maps', 'Field artillery', 'Warships at sea', 'An overseas coastal fort']],
  ['American Revolution', ['Colonial soldiers facing British redcoats', 'Mustering and supplies', 'The countryside at war', 'Life in an encampment', 'Discussion of independence']],
  ['Signing of the United States Constitution', ['Delegates signing in Philadelphia', 'Discussion around the table', 'Quill, ink and parchment', 'Delegates awaiting their turn', 'The proposed document in the hall']],
  ['French Revolution', ['A crowd at the Bastille', 'Citizens in the streets', 'Debate in an assembly', 'Pamphlets changing hands', 'Tricolours in a public square']],
  ['Reign of Napoleon', ['Napoleon, the imperial eagle and a map table', 'Infantry and drummers', 'Cavalry and cannon', 'Imperial ceremony', 'Administration at a desk']],
  ['Carrington Event', ['Watching the aurora', 'An operator at the telegraph key', 'Disrupted wires and instruments', 'Telegraph equipment and its operator', 'Telegraph stations beneath the aurora']],
  ['American Civil War', ['Union and Confederate soldiers', 'Life in the field camp', 'Railways and supply wagons', 'Care for the wounded', 'Civilians and damaged buildings']],
  ['World War I', ['Soldiers in a trench', 'Wire and artillery', 'A biplane overhead', 'Medical care behind the lines', 'Troops and civilians at a station']],
  ['Great Depression', ['Waiting in a breadline', 'Closed factory gates', 'Looking for work', 'A family at a sparse table', 'Neighbours sharing food']],
  ['World War II', ['Tanks and aircraft', 'Workers making equipment', 'Soldiers and supply vehicles', 'Rescue among damaged buildings', 'Civilians helping rebuild']],
  ['Cold War', ['Officials of opposing blocs', 'A dividing wall and watchtower', 'A guarded border', 'Rockets and a satellite', 'Openings in the wall']]
];

export const tapestryScenes = new Map(entries.map(([title, facets], index) => [title, {
  atlas: Math.floor(index / 7), row: index % 7, facets
}]));

// Explicit art references keep chapter pictures independent of data ordering.
const chapterAtlas = { file: 'images/tapestry/landscape-b-context-chapters.png', width: 1774, height: 887,
  rows: [[0,142], [145,284], [288,424], [429,556], [560,693], [697,795], [799,887]]
    .map(([top, bottom]) => [top, bottom, Array.from({ length: 6 }, (_, i) => i * 1774 / 5)]) };
const chapterScenes = [
  ['industry-water', 0, ['Water-powered mill', 'Textile workers', 'Mining pump', 'Canal transport', 'Riverside factory']],
  ['industry-steam', 1, ['Beam engine', 'Mechanics and tools', 'Furnace workers', 'Machine assembly', 'Factory yard']],
  ['industry-community', 2, ['Factory workers', 'Textile production', 'Workers’ housing', 'Steam transport', 'Community market']],
  ['atlantic-communities', 3, ['African families and artisans', 'Forced departure', 'Coastal fort', 'Atlantic crossing', 'Caribbean coast']],
  ['atlantic-resistance', 4, ['Plantation labour', 'Sugar processing', 'Family and community', 'Organised resistance', 'Abolition campaigning']],
  ['haitian-revolution', 5, ['Organisers meeting', 'Revolutionary forces', 'Political leadership', 'Constitutional debate', 'Independence']],
  ['telegraph-networks', 6, ['Batteries and experiments', 'Telegraph operators', 'Wires across countryside', 'Cable laying', 'Receiving station']]
];
// The retry path must use a distinct, already-shipped source if the chapter
// atlas cannot be decoded. These legacy panoramas retain the same seven rows.
for (const [key, row, facets] of chapterScenes) tapestryScenes.set(key, {
  customAtlas: chapterAtlas,
  fallbackAtlas: originalTapestryAtlases[key.startsWith('telegraph') ? 2 : 1],
  row,
  facets
});
tapestryScenes.set('industry-community', { ...tapestryScenes.get('industry-community'), facetRange: [0, 3],
  facets: ['Factory workers', 'Textile production', 'Workers’ housing'] });
// Disjoint crops of one authored sequence, never repeated whole panels.
tapestryScenes.set('atlantic-abolition', { customAtlas: chapterAtlas, fallbackAtlas: originalTapestryAtlases[1], row: 4,
  facets: ['Abolition campaigners'], facetRange: [4, 5] });
tapestryScenes.set('atlantic-resistance', { ...tapestryScenes.get('atlantic-resistance'), facetRange: [0, 4] });
tapestryScenes.set('telegraph-experiments', { ...tapestryScenes.get('telegraph-networks'), facetRange: [0, 3] });
tapestryScenes.set('telegraph-cable', { ...tapestryScenes.get('telegraph-networks'), facetRange: [3, 5] });

const scienceAtlas = { file: 'images/tapestry/landscape-b-context-science.png', width: 1376, height: 475,
  rows: [[2,150], [163,312], [326,474]]
    .map(([top, bottom]) => [top, bottom, Array.from({ length: 6 }, (_, i) => i * 1376 / 5)]) };
const scienceScenes = [
  ['electrical-standardization', 0, ['Spinning resistance coil', 'Mirror galvanometer and balance', '1875 Metre Convention', '1881 Paris Electrical Congress', 'BIPM Sèvres prototypes']],
  ['electrification-currents', 1, ['Arc streetlamp and dynamo', 'DC generating station', 'AC transformers and motor', '1893 Chicago exhibition', 'Niagara hydroelectric grid']],
  ['wireless-era', 2, ['Spark-gap coil and aerial', 'Coastal masts and kite', 'Ionospheric wave arc', 'Maritime wireless station', 'Vacuum-tube radio receiver']]
];
for (const [key, row, facets] of scienceScenes) tapestryScenes.set(key, {
  customAtlas: scienceAtlas,
  fallbackAtlas: originalTapestryAtlases[2],
  row,
  facets
});
tapestryScenes.set('electrification-dc', { ...tapestryScenes.get('electrification-currents'), facetRange: [0, 2],
  facets: ['Arc streetlamp and dynamo', 'DC generating station'] });
tapestryScenes.set('electrification-ac', { ...tapestryScenes.get('electrification-currents'), facetRange: [2, 5],
  facets: ['AC transformers and motor', '1893 Chicago exhibition', 'Niagara hydroelectric grid'] });
tapestryScenes.set('wireless-spark', { ...tapestryScenes.get('wireless-era'), facetRange: [0, 3],
  facets: ['Spark-gap coil and aerial', 'Coastal masts and kite', 'Ionospheric wave arc'] });
tapestryScenes.set('wireless-radio', { ...tapestryScenes.get('wireless-era'), facetRange: [3, 5],
  facets: ['Maritime wireless station', 'Vacuum-tube radio receiver'] });
tapestryScenes.delete('electrification-currents');
tapestryScenes.delete('wireless-era');

// Reuse requires an explicitly compatible era. No undated source migrates into
// later gaps. These are editorial art ranges, not new historical event dates.
for (const [key, range] of [
  ['The Renaissance', [1400,1600]], ['Protestant Reformation', [1517,1648]],
  ['industry-water', [1760,1777]], ['industry-steam', [1777,1812]],
  ['industry-community', [1812,1830]], ['atlantic-communities', [1501,1650]],
  ['atlantic-resistance', [1650,1780]], ['atlantic-abolition', [1780,1866]],
  ['telegraph-experiments', [1830,1850]], ['telegraph-cable', [1850,1866]],
  ['electrical-standardization', [1861,1889]], ['electrification-dc', [1878,1888]],
  ['electrification-ac', [1888,1900]], ['wireless-spark', [1895,1914]],
  ['wireless-radio', [1914,1925]]
]) tapestryScenes.get(key).continuationRange = range;

const winterAtlas = { file: 'images/tapestry/landscape-b-winter-eras.png', width: 1855, height: 848,
  rows: [[0,171], [176,350], [356,520], [525,684], [688,848]]
    .map(([top, bottom]) => [top, bottom, Array.from({ length: 6 }, (_, i) => i * 1855 / 5)]) };
const winterEras = [[1600,1700], [1700,1750], [1750,1800], [1800,1830], [1830,1850]];
tapestryScenes.get('The Little Ice Age').continuationSources = winterEras.map(([startYear,endYear],row) => {
  const scene = `winter-era-${startYear}`;
  tapestryScenes.set(scene, { customAtlas: winterAtlas, row,
    facets: ['Winter travel', 'Fuel and household work', 'Cold-weather countryside', 'River and canal transport', 'Village community'] });
  return { startYear,endYear,scene };
});

// Failed custom art retries against neutral, era-independent countryside.
// Never substitute a legacy event with unrelated costumes or historical claims.
const quietFallbackAtlas = { file: 'images/tapestry/landscape-b-quiet-chapters.png', width: 1774, height: 887,
  rows: [[0,144], [148,291], [295,438], [442,586], [591,735], [741,887]]
    .map(([top,bottom]) => [top,bottom,Array.from({ length: 6 }, (_,i) => i * 1774 / 5)]) };
for (const scene of tapestryScenes.values()) if (scene.customAtlas) {
  scene.fallbackAtlas = quietFallbackAtlas;
  scene.fallbackRow = scene.row % quietFallbackAtlas.rows.length;
}

// Bayeux sheets keep their original PNG pixels. Row starts include the narrow
// animal border; measured cuts separate motifs without borrowing the next row.
// Five authored action groups remain the source of each fixed cloth facet.
export const bayeuxAtlases = [
  { sheet: 'early', width: 1774, height: 887, bounds: [[0,120],[120,263],[263,400],[400,533],[533,651],[651,767],[767,887]] },
  { sheet: 'revolutions', width: 1774, height: 887, bounds: [[0,127],[127,261],[261,397],[397,534],[534,657],[657,768],[768,887]] },
  { sheet: 'modern', width: 1774, height: 887, bounds: [[0,150],[150,271],[271,411],[411,538],[538,661],[661,797],[797,887]] },
  { sheet: 'context-chapters', width: 1774, height: 887, bounds: [[0,132],[132,275],[275,410],[410,548],[548,683],[683,800],[800,887]] },
  { sheet: 'winter-eras', width: 1774, height: 887, bounds: [[0,188],[188,371],[371,553],[553,732],[732,887]] },
  { sheet: 'context-science', width: 1376, height: 768, bounds: [[0,230],[230,475],[475,768]] }
].map(({ sheet, width, height, bounds }) => ({ file: `images/tapestry/bayeux-${sheet}.webp`, width, height,
  rows: bounds.map(([top, bottom]) => [top, bottom,
    Array.from({ length: 6 }, (_, i) => i * width / 5)]) }));

// Both styles share scene identities and chronological footprints. Landscape
// retains its existing sources and crops; Tapestry uses the approved redraws.
export const artworkStyles = {
  landscape: { reference: 'images/tapestry/style-reference-landscape.png',
    atlases: [...tapestryAtlases, chapterAtlas, winterAtlas, scienceAtlas] },
  tapestry: { reference: 'images/tapestry/style-reference-bayeux.png',
    atlases: bayeuxAtlases }
};

export function getPanoramaStrip(scene, original = false, style = 'landscape') {
  const customIndex = scene.customAtlas === chapterAtlas ? 3
    : scene.customAtlas === winterAtlas ? 4 : 5;
  // A failed Bayeux WebP retries its own PNG master, keeping the subject,
  // era and measured crop. Landscape keeps its established fallback sources.
  const atlas = style === 'tapestry'
    ? artworkStyles.tapestry.atlases[scene.customAtlas ? customIndex : scene.atlas]
    : original && scene.fallbackAtlas
    ? scene.fallbackAtlas
    : scene.customAtlas ? artworkStyles[style].atlases[customIndex]
      : (original ? originalTapestryAtlases : artworkStyles[style].atlases)[scene.atlas];
  const row = style !== 'tapestry' && original && scene.fallbackAtlas ? scene.fallbackRow ?? scene.row : scene.row;
  const source = style === 'tapestry' && original
    ? { ...atlas, file: atlas.file.replace('.webp', '.png') } : atlas;
  const rowHeight = atlas.height / 7;
  // Use measured row and action-group boundaries, since the hand-drawn
  // panoramas do not divide into a mathematically exact grid.
  const [top, bottom, edges] = atlas.rows?.[row] ?? [row * rowHeight + rowHeight * 0.04,
    (row + 1) * rowHeight - rowHeight * 0.04, Array.from({ length: 6 }, (_, index) => index * atlas.width / 5)];
  const cropHeight = bottom - top;
  const [first, last] = scene.facetRange || [0, edges.length - 1];
  const x = edges[first];
  return { atlas: source, x, y: top, width: edges[last] - x, height: cropHeight,
    facets: scene.facets, edges: edges.slice(first, last + 1).map(edge => edge - x) };
}
