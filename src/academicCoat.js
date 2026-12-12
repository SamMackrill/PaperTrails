function createAcademicPlaceholderCoat() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'detail-academic-coat detail-academic-coat-placeholder');
  svg.setAttribute('viewBox', '0 0 32 34');
  svg.setAttribute('aria-hidden', 'true');

  const building = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  building.setAttribute('class', 'detail-academic-placeholder-icon');
  building.setAttribute('d', 'M4 12 16 5l12 7M6 14h20M8 15v11m5-11v11m6-11v11m5-11v11M5 28h22');
  svg.appendChild(building);
  return svg;
}

// Frame the emblem separately from its accompanying text or blank margins.
// [source width, left, top, width, height] in pixels or SVG viewBox units.
const frames = {
  'andover-newton-theological-school.png': [189, 3, 4, 38, 45],
  'case-western-reserve-university.png': [120, 0, 0, 12, 12],
  'college-of-wooster.png': [120, 0, 0, 32, 31],
  'ecole-des-ponts-paristech.png': [250, 10, 10, 230, 200],
  'ecole-normale-superieure.png': [120, 0, 4, 40, 44],
  'eth-zurich.png': [120, 0, 0, 36, 13],
  'indian-institute-of-science.png': [3508, 845, 390, 1820, 1700],
  'institut-d-optique-graduate-school.svg': [342, 11, 24, 140, 83],
  'institute-for-advanced-study.png': [120, 0, 0, 39, 25],
  'leiden-university.png': [120, 28, 1, 64, 75],
  'martin-luther-university-halle-wittenberg.png': [120, 0, 0, 35, 18],
  'mines-paris-psl.png': [250, 0, 0, 113, 75],
  'moscow-state-university.jpg': [248, 66, 6, 126, 126],
  'rice-university.png': [250, 5, 5, 74, 87],
  'scuola-normale-superiore-di-pisa.svg': [788, 0, 0, 356, 474],
  'technical-university-of-munich.svg': [336, 205, 0, 131, 70],
  'university-of-amsterdam.png': [250, 0, 0, 28, 28],
  'university-of-basel.png': [250, 0, 0, 83, 80],
  'university-of-caen-normandy.svg': [147.4, 0, 0, 78, 78],
  'university-of-dhaka.png': [300, 70, 23, 160, 205],
  'university-of-erlangen-nuremberg.png': [120, 0, 0, 57, 25],
  'university-of-ferrara.svg': [400, 0, 0, 172, 178],
  'university-of-geneva.svg': [163.7, 0, 0, 45, 47.2],
  'university-of-genoa.png': [250, 90, 0, 70, 87],
  'university-of-glasgow.svg': [278, 0, 0, 57, 87],
  'university-of-gottingen.svg': [500.44, 0, 0, 119, 89.2],
  'university-of-graz.jpg': [469, 72, 70, 325, 275],
  'university-of-hamburg.svg': [392, 0, 0, 97, 97],
  'university-of-lille.svg': [300, 0, 0, 87, 100],
  'university-of-pennsylvania.svg': [562.5, 0, 0, 162, 184.4],
  'university-of-pisa.jpg': [1073, 154, 35, 766, 785],
  'university-of-poitiers.svg': [665, 196, 0, 302, 183],
  'university-of-tubingen.svg': [269, 220, 10, 42, 60],
  'uppsala-university.svg': [290, 85, 45, 118, 119],
  'vienna-polytechnic-institute.svg': [798, 0, 0, 303, 302],
  'williams-college.png': [250, 66, 25, 118, 118],
};

// These marks have no separate shield or seal to extract.
const wordmarks = new Set([
  'bryn-mawr-college.png',
  'california-institute-of-technology.png',
  'city-college-of-new-york.png',
  'oberlin-college.svg',
  'paris-observatory.png',
  'politecnico-di-milano.svg',
  'university-of-chicago.png',
  'university-of-manchester.png',
  'university-of-rochester.png',
]);

function frameEmblem(image, [sourceWidth, left, top, width, height]) {
  const frame = document.createElement('span');
  frame.className = 'detail-academic-crop';
  const size = Math.max(width, height);
  frame.style.width = `${100 * width / size}%`;
  frame.style.height = `${100 * height / size}%`;
  image.style.width = `${100 * sourceWidth / width}%`;
  image.style.left = `${-100 * left / width}%`;
  image.style.top = `${-100 * top / height}%`;
  frame.append(image);
  return frame;
}

export function createAcademicCoat({ coat }) {
  if (!coat) return createAcademicPlaceholderCoat();

  const name = coat.split('/').pop();
  const badge = document.createElement('span');
  badge.className = 'detail-academic-coat detail-academic-coat-image';
  badge.classList.toggle('detail-academic-wordmark', wordmarks.has(name));
  badge.dataset.coat = name;
  badge.setAttribute('aria-hidden', 'true');
  const fallback = () => badge.replaceWith(createAcademicPlaceholderCoat());

  // Canterbury supplies an SVG sprite with no default visible artwork.
  if (name === 'university-of-canterbury.svg') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '85 21 29 36');
    const use = document.createElementNS(svg.namespaceURI, 'use');
    use.setAttribute('href', coat + '#lg-logo');
    use.addEventListener('error', fallback, { once: true });
    svg.appendChild(use);
    badge.append(svg);
  } else {
    const image = document.createElement('img');
    image.alt = '';
    image.decoding = 'async';
    image.addEventListener('error', fallback, { once: true });
    image.src = coat;
    badge.append(frames[name] ? frameEmblem(image, frames[name]) : image);
  }
  return badge;
}
