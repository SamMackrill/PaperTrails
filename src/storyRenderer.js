import { inscriptionText, layoutStoryInscriptions, paintStoryInscriptions } from './storyInscriptions.js?v=woven-latin-1';
import { layoutStory, foldStory, exposedStory, storyCamera } from './storyLayout.js?v=edge-pull-1';
import { createCloth, clothFrame, HEM } from './storyCloth.js?v=woven-latin-1';
import { meshRenderer } from './clothMesh.js?v=edge-pull-1';
import { rows as meshRows } from './edgePull.js?v=edge-pull-1';
import { layoutScientificBorder, exposedScientificBorder, scientificBorderFrame, scientificBorderY } from './scientificBorders.js?v=pass2-tapestry-refresh-v1';
import { paintLinen, paintFragmentLinen } from './linenBacking.js?v=pass2-cloth-dynamics-v1';
import { analyzeClothFolds, clothSelvageRelief } from './clothDynamics.js?v=pass2-cloth-dynamics-v1';
import { BOUNDARY_DIVIDER_ATLAS, boundarySpecs, fragmentEdgeFeathers, exposedFlatBoundaries, drawFeatheredPanelSlice, drawBoundaryDivider, drawBorderJoinAlignment, drawAlignedBorderSlice } from './tapestryBoundaries.js?v=pass2-boundaries-v4';
import { contextDate } from './contextModel.js?v=pass2-chapters-v2';
import { recordKey } from './itemIdentity.js';
import { xToYear } from './timeScale.js?v=3';
import { config } from './config.js?v=16';
import { scientists, discoveries } from './dataLoader.js?v=pass2-tapestry-refresh-v1';
import { scientificStoryRecords } from './storyScience.js';
import { exposedPhotographyTargets } from './photographyBorders.js?v=pass2-tapestry-refresh-v1';
import { drawInscription } from './stitchedInscriptions.js?v=pass2-latin-retries-v1';
const models = new WeakMap();
const images = new Map();

export function loadStoryImage(file) {
  if (!images.has(file)) images.set(file, new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => {
      if (file.endsWith('.webp')) loadStoryImage(file.replace('.webp', '.png')).then(resolve);
      else resolve(null);
    };
    image.src = file;
  }));
  return images.get(file);
}

function makeRecord(model, event) {
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'tapestry-scene';
  button.dataset.itemKey = event.itemKey || recordKey('event', event); button.dataset.tooltipAnchor = 'scene';
  const caption = document.createElement('span');
  caption.className = 'tapestry-caption sr-only'; caption.lang = 'la';
  const entry = { button, caption, hits: [], event };
  button.addEventListener('click', () => model.onSelect(button, entry.event));
  model.ribbon.append(button, caption);
  return entry;
}

function positionRecords(model, fragments, worldLeft, screenX, viewport) {
  for (const record of model.layout.records) {
    const entry = model.records.get(record.event.id);
    const spans = record.subjects.flatMap(subject => fragments.flatMap(fragment => {
      const a = Math.max(subject.sourceX, fragment.sourceX);
      const b = Math.min(subject.sourceX + subject.sourceWidth, fragment.sourceX + fragment.width);
      if (b <= a) return [];
      const left = Math.max(0, screenX(fragment.left + a - fragment.sourceX));
      const right = Math.min(viewport, screenX(fragment.left + b - fragment.sourceX));
      return right <= left ? [] : [{ left, width: right - left }];
    }));
    const first = spans.length ? Math.min(...spans.map(s => s.left)) : 0;
    const last = spans.length ? Math.max(...spans.map(s => s.left + s.width)) : 0;
    entry.button.style.cssText = `left:${worldLeft + first}px;width:${Math.max(1, last - first)}px;top:${model.borderHeight}px;height:${model.artHeight}px;pointer-events:none`;
    // Concealed records retain accessible descriptions but no invisible tab
    // stops. Existing search and navigation can still select those records.
    entry.button.tabIndex = spans.length ? 0 : -1;
    entry.button.dataset.artRendered = String(spans.length > 0 && Boolean(model.loaded.get(model.layout.panels.find(p => p.id === record.subjects[0]?.panel)?.atlas.file)));
    entry.button.dataset.foldOpen = String(model.pose.progress);
    spans.forEach((span, i) => {
      const hit = entry.hits[i] || document.createElement('span'); hit.className = 'tapestry-story-hit';
      hit.style.cssText = `left:${span.left - first}px;top:0;width:${span.width}px;height:100%`;
      if (!entry.hits[i]) { entry.button.appendChild(hit); entry.hits.push(hit); }
    });
    while (entry.hits.length > spans.length) entry.hits.pop().remove();
    entry.caption.hidden = !spans.length;
  }
}

function fallback(model) {
  model.renderer?.dispose(model.texture);
  model.renderer = null;
  model.texture = null;
  model.scratch = null;
  model.ribbon.dataset.cloth = 'canvas';
  // A WebGL canvas cannot subsequently acquire a 2D context.
  const canvas = model.canvas.cloneNode(false);
  model.canvas.replaceWith(canvas);
  model.canvas = canvas;
}

function paint(model, container) {
  const { ribbon, canvas, height, width } = model;
  const view = container.getBoundingClientRect();
  const worldLeft = Math.max(0, view.left - ribbon.getBoundingClientRect().left);
  const viewport = Math.min(width - worldLeft, container.clientWidth);
  if (viewport <= 0) return;
  const halfView = viewport / 2;
  const year = xToYear(worldLeft + halfView, width);
  const bounds = {
    startYear: xToYear(halfView, width),
    endYear: xToYear(Math.max(halfView, width - halfView), width)
  };
  const frame = model.renderer && clothFrame(model.cloth, year, bounds, viewport,
    model.pose.progress, performance.now(), model.reduced.matches);
  const camera = frame ? 0 : storyCamera(year, model.pose, viewport, bounds);
  const fragments = frame ? frame.fragments : exposedStory(model.pose);
  const screenX = frame ? frame.screenX : x => x - camera;
  const inset = frame ? HEM : 0;
  const materialWidth = frame ? frame.width : viewport;
  const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
  canvas.style.left = `${worldLeft}px`; canvas.style.width = `${viewport}px`; canvas.style.height = `${height + 2 * inset}px`;
  const pixels = Math.ceil(viewport * pixelRatio), rows = Math.ceil((height + 2 * inset) * pixelRatio);
  if (canvas.width !== pixels) canvas.width = pixels;
  if (canvas.height !== rows) canvas.height = rows;
  const sheet = frame ? model.scratch : canvas;
  if (frame) {
    const textureWidth = Math.min(model.renderer.maxSize, Math.ceil(materialWidth * pixelRatio));
    const textureHeight = Math.ceil(height * pixelRatio);
    if (sheet.width !== textureWidth) sheet.width = textureWidth;
    if (sheet.height !== textureHeight) sheet.height = textureHeight;
  }
  const ink = sheet.getContext('2d');
  ink.setTransform(sheet.width / materialWidth, 0, 0, sheet.height / height, 0, 0);
  paintLinen(ink, materialWidth, height, camera);
  positionRecords(model, fragments, worldLeft, screenX, viewport);
  const borderTargets = exposedPhotographyTargets(model.borders, fragments);
  for (const [id, button] of model.borderTargets) {
    const spans = borderTargets.filter(target => target.revision.milestoneId === id && model.loaded.get(target.file))
      .map(target => {
        const row = target.side === 'top' ? 0 : meshRows;
        const left = screenX(target.left, row);
        const dy = frame ? frame.screenY(target.left + target.width / 2, row) : 0;
        return { ...target, left, dy, width: screenX(target.left + target.width, row) - left };
      })
      .filter(target => target.left + target.width > 0 && target.left < viewport)
      .map(target => ({ ...target, width: Math.min(viewport, target.left + target.width) - Math.max(0, target.left), left: Math.max(0, target.left) }));
    const first = spans.length ? Math.min(...spans.map(s => s.left)) : 0;
    const last = spans.length ? Math.max(...spans.map(s => s.left + s.width)) : 0;
    button.style.cssText = `left:${worldLeft + first}px;top:0;width:${Math.max(1, last - first)}px;height:${height}px`;
    spans.forEach((span, i) => {
      const hit = button.children[i] || document.createElement('span');
      hit.className = 'tapestry-story-hit';
      hit.style.cssText = `left:${span.left - first}px;top:${scientificBorderY(span, model) + span.dy}px;width:${span.width}px;height:${span.height}px`;
      if (!hit.parentNode) button.appendChild(hit);
    });
    while (button.children.length > spans.length) button.lastElementChild.remove();
    button.tabIndex = spans.length ? 0 : -1;
  }
  paintMaterial(model, ink, fragments, camera, materialWidth, sheet.width / materialWidth, pixelRatio);
  if (frame) {
    model.renderer.begin(viewport, height);
    model.texture = model.renderer.upload(sheet, model.texture);
    model.renderer.paint(model.texture, frame.width, 'wave', v => frame.mesh[v * meshRows], 0);
    if (frame.moving && !model.raf) {
      model.raf = requestAnimationFrame(() => {
        model.raf = 0;
        updateStory(ribbon, ribbon.parentElement?.parentElement);
      });
    }
  }
  const failed = [...model.loaded.values()].some(value => !value);
  ribbon.dataset.artReady = model.loading ? 'false' : failed ? 'fallback' : 'true';
  ribbon.setAttribute('aria-busy', String(model.loading));
  model.status.hidden = model.loading || !failed;
  ribbon.dataset.cameraYear = String(year); ribbon.dataset.cameraX = String(frame ? frame.camera : camera);
}

function paintMaterial(model, ink, fragments, camera, viewport, pixelRatio, glyphRatio) {
  const { height, borderHeight: artTop } = model;
  ink.translate(-camera, 0);
  // Paint anchored linen weave per fragment so flax fibers physically glide
  // with each cloth pleat as it unfolds, then draw wool embroidery and borders.
  for (const fragment of fragments) {
    const { left, sourceX, width: exposedWidth } = fragment;
    if (left + exposedWidth < camera || left > camera + viewport) continue;
    paintFragmentLinen(ink, left, exposedWidth + 0.5, height, left - sourceX);
  }
  if (model.glyphRatio !== glyphRatio) {
    model.glyphRatio = glyphRatio;
    model.glyphs = new Map();
  }
  const bitmapFor = inscription => {
    if (!model.glyphs.has(inscription.key)) {
      const canvas = document.createElement('canvas');
      drawInscription(canvas, inscription, glyphRatio);
      model.glyphs.set(inscription.key, canvas);
    }
    return model.glyphs.get(inscription.key);
  };
  const boundaries = model.boundaries || [];
  const dividerAtlas = model.loaded.get(BOUNDARY_DIVIDER_ATLAS);
  for (const fragment of fragments) {
    const { panel, left, sourceX, width: exposedWidth } = fragment;
    if (left + exposedWidth < camera || left > camera + viewport) continue;
    paintStoryInscriptions(ink, model.inscriptions.get(panel.id), fragment, artTop, bitmapFor);
    const image = model.loaded.get(panel.atlas.file);
    // Each band remains one authored historical scene without compositing
    // separate historical events or extra baselines; non-narrative seam
    // dividers bridge only panel boundaries (docs/tapestry-boundary-dividers.md).
    if (image) {
      const edgeInfo = fragmentEdgeFeathers(fragment, boundaries);
      // Transparent thread artwork shares one linen backing. Opaque wool
      // interrupts lettering naturally; panel boundaries feather gently into
      // the linen before Bayeux scene dividers bridge the join.
      drawFeatheredPanelSlice(ink, image, panel, fragment, artTop, model.artHeight, edgeInfo, pixelRatio);
      ink.globalCompositeOperation = 'source-over';
    }
    for (const border of exposedScientificBorder(model.borders, fragment)) {
      const drawing = model.loaded.get(border.file);
      if (!drawing) continue;
      const y = scientificBorderY(border, model);
      drawAlignedBorderSlice(ink, drawing, border, y);
    }
  }
  const flatJoins = exposedFlatBoundaries(fragments, boundaries);
  // Smoothly align subtle border framing threads across flat inter-panel joins
  // before placing the embroidered Bayeux dividers and ground-braid bridges.
  for (const { x } of flatJoins) {
    if (x + 60 < camera || x - 60 > camera + viewport) continue;
    drawBorderJoinAlignment(ink, x, model.borderHeight, model.bottomBorderHeight, model.artHeight);
  }
  if (dividerAtlas) {
    for (const fragment of fragments) {
      if (fragment.left + fragment.width < camera || fragment.left > camera + viewport) continue;
      for (const boundary of boundaries) {
        drawBoundaryDivider(ink, dividerAtlas, boundary, fragment, artTop, model.artHeight);
      }
    }
  }
  // Physical cloth fold optics: soft multiply-blended cast shadows onto the
  // recessed under-cloth, warm sunlit linen crests on turned upper lips, and a
  // subtle selvage drape shadow that flattens completely at full opening.
  const folds = analyzeClothFolds(fragments);
  const visibleFolds = folds.filter(f => f.x + f.shadowWidth + 8 >= camera && f.x - f.shadowWidth - 8 <= camera + viewport);
  if (visibleFolds.length) {
    ink.save();
    ink.globalCompositeOperation = 'multiply';
    for (const fold of visibleFolds) {
      const { x, upperSide, depth, shadowWidth, valleyWidth } = fold;
      const alpha = 0.28 * depth;
      if (upperSide === 'left' && shadowWidth > 0.5) {
        const cast = ink.createLinearGradient(x, 0, x + shadowWidth, 0);
        cast.addColorStop(0, `rgba(72,46,26,${alpha})`);
        cast.addColorStop(0.28, `rgba(88,58,34,${alpha * 0.55})`);
        cast.addColorStop(0.68, `rgba(104,72,44,${alpha * 0.16})`);
        cast.addColorStop(1, 'rgba(104,72,44,0)');
        ink.fillStyle = cast;
        ink.fillRect(x, 0, shadowWidth, height);
      } else if (upperSide === 'right' && shadowWidth > 0.5) {
        const cast = ink.createLinearGradient(x, 0, x - shadowWidth, 0);
        cast.addColorStop(0, `rgba(72,46,26,${alpha})`);
        cast.addColorStop(0.28, `rgba(88,58,34,${alpha * 0.55})`);
        cast.addColorStop(0.68, `rgba(104,72,44,${alpha * 0.16})`);
        cast.addColorStop(1, 'rgba(104,72,44,0)');
        ink.fillStyle = cast;
        ink.fillRect(x - shadowWidth, 0, shadowWidth, height);
      } else if (valleyWidth > 0.5) {
        const leftV = ink.createLinearGradient(x - valleyWidth, 0, x, 0);
        leftV.addColorStop(0, 'rgba(92,62,36,0)');
        leftV.addColorStop(0.65, `rgba(82,54,30,${alpha * 0.45})`);
        leftV.addColorStop(1, `rgba(64,40,22,${alpha * 0.92})`);
        ink.fillStyle = leftV;
        ink.fillRect(x - valleyWidth, 0, valleyWidth, height);
        const rightV = ink.createLinearGradient(x, 0, x + valleyWidth, 0);
        rightV.addColorStop(0, `rgba(64,40,22,${alpha * 0.92})`);
        rightV.addColorStop(0.35, `rgba(82,54,30,${alpha * 0.45})`);
        rightV.addColorStop(1, 'rgba(92,62,36,0)');
        ink.fillStyle = rightV;
        ink.fillRect(x, 0, valleyWidth, height);
      }
      // Crisp linen tuck crease in the deep fold pocket.
      ink.fillStyle = `rgba(62,38,20,${0.26 * depth})`;
      ink.fillRect(x - 0.5, 0, 1, height);
    }
    ink.restore();

    // Warm raking highlight along the rounded upper lip catching light.
    ink.save();
    for (const fold of visibleFolds) {
      const { x, upperSide, depth, crestWidth } = fold;
      if (crestWidth <= 0.5) continue;
      const hi = 0.46 * depth;
      if (upperSide === 'left' || upperSide === 'valley') {
        const crest = ink.createLinearGradient(x - crestWidth, 0, x, 0);
        crest.addColorStop(0, 'rgba(255,248,224,0)');
        crest.addColorStop(0.6, `rgba(255,248,224,${hi})`);
        crest.addColorStop(1, `rgba(232,216,184,${hi * 0.4})`);
        ink.fillStyle = crest;
        ink.fillRect(x - crestWidth, 0, crestWidth, height);
      }
      if (upperSide === 'right' || upperSide === 'valley') {
        const crest = ink.createLinearGradient(x, 0, x + crestWidth, 0);
        crest.addColorStop(0, `rgba(232,216,184,${hi * 0.4})`);
        crest.addColorStop(0.4, `rgba(255,248,224,${hi})`);
        crest.addColorStop(1, 'rgba(255,248,224,0)');
        ink.fillStyle = crest;
        ink.fillRect(x, 0, crestWidth, height);
      }
    }
    // Soft draped selvage contour shadow at top & bottom hems near active folds;
    // settles cleanly to 0px as the cloth pulls flat at maximum zoom.
    if (model.pose.progress < 0.999) {
      const step = 12;
      const startX = Math.floor(camera / step) * step;
      const endX = camera + viewport + step;
      ink.fillStyle = `rgba(58,36,18,${0.24 * (1 - model.pose.progress)})`;
      ink.beginPath();
      ink.moveTo(startX, 0);
      for (let x = startX; x <= endX; x += step) {
        ink.lineTo(x, clothSelvageRelief(x, visibleFolds, model.pose.progress));
      }
      ink.lineTo(endX, 0);
      ink.closePath();
      ink.fill();

      ink.beginPath();
      ink.moveTo(startX, height);
      for (let x = startX; x <= endX; x += step) {
        ink.lineTo(x, height - clothSelvageRelief(x, visibleFolds, model.pose.progress));
      }
      ink.lineTo(endX, height);
      ink.closePath();
      ink.fill();
    }
    ink.restore();
  }
}

export function renderStory(timeline, events, width, height, top, scale, onSelect) {
  let ribbon = timeline.querySelector('.tapestry-story');
  if (!ribbon) {
    ribbon = document.createElement('div'); ribbon.className = 'tapestry-ribbon tapestry-story';
    ribbon.dataset.artStyle = 'tapestry'; ribbon.setAttribute('role', 'group');
    ribbon.setAttribute('aria-label', 'One continuous Bayeux embroidered historical narrative. Concurrent subjects are drawn together. Cloth folds reveal detail as you pan and zoom. Picture width is symbolic, not event duration. Select a subject for its recorded dates, English details and evidence.');
    const canvas = document.createElement('canvas'); canvas.className = 'tapestry-story-canvas';
    canvas.setAttribute('aria-hidden', 'true'); ribbon.appendChild(canvas);
    const status = document.createElement('span'); status.className = 'tapestry-art-status';
    status.setAttribute('role', 'status'); status.hidden = true;
    status.textContent = 'Some artwork could not load. Select a subject for details, or switch to Bars.';
    ribbon.appendChild(status);
    const model = { ribbon, canvas, status, records: new Map(), borderTargets: new Map(), loaded: new Map(),
      generation: 0, reduced: window.matchMedia('(prefers-reduced-motion: reduce)') };
    models.set(ribbon, model);
    try {
      model.renderer = meshRenderer(canvas, height, HEM);
      model.scratch = document.createElement('canvas');
      ribbon.dataset.cloth = 'edge-pull';
      canvas.addEventListener('webglcontextlost', () => {
        if (model.disposed) return;
        fallback(model);
        updateStory(ribbon, ribbon.parentElement?.parentElement);
      }, { once: true });
    } catch {
      fallback(model);
    }
  }
  const model = models.get(ribbon);
  Object.assign(model, { width, height: Math.max(1, height - top - 16), onSelect });
  const previousHeight = model.artHeight;
  Object.assign(model, scientificBorderFrame(model.height));
  model.layout = layoutStory([...events, ...scientificStoryRecords(scientists, discoveries)], width, model.artHeight);
  if (model.renderer && previousHeight !== model.artHeight) model.cloth = createCloth(model.layout);
  model.boundaries = boundarySpecs(model.layout.panels, model.artHeight);
  if (previousHeight !== model.artHeight) {
    model.borders = layoutScientificBorder(model.layout);
  }
  for (const border of model.borders.filter(border => border.revision)) {
    const discovery = discoveries.find(d => d.id === border.revision.milestoneId);
    if (!discovery || model.borderTargets.has(discovery.id)) continue;
    const button = document.createElement('button'); button.type = 'button'; button.className = 'tapestry-border-target';
    button.dataset.itemKey = `discovery:${discovery.id}`;
    button.dataset.tooltip = `${discovery.title} · ${discovery.year}`;
    button.setAttribute('aria-label', `${discovery.title}, ${discovery.year}. Open milestone details.`);
    button.addEventListener('click', event => {
      event.stopPropagation(); model.onSelect(button, { ...discovery, startYear: discovery.year, endYear: discovery.year });
    });
    model.borderTargets.set(discovery.id, button); ribbon.appendChild(button);
  }
  model.pose = foldStory(model.layout, timeline.parentElement?.clientWidth || width / scale, scale);
  ribbon.style.cssText = `top:${top + 8}px;width:${width}px;height:${model.height}px`;
  ribbon.dataset.foldOpen = String(model.pose.progress); ribbon.dataset.zoomLimit = String(config.MAX_SCALE);
  ribbon.dataset.materialWidth = String(model.layout.materialWidth); ribbon.dataset.linearPanels = String(model.layout.panels.length);
  const active = new Set();
  let reletter = previousHeight !== model.artHeight;
  for (const { event } of model.layout.records) {
    active.add(event.id);
    const entry = model.records.get(event.id) || makeRecord(model, event);
    model.records.set(event.id, entry); entry.event = event;
    entry.button.dataset.startYear = String(event.startYear); entry.button.dataset.endYear = String(event.endYear);
    const heading = `${event.title} · ${contextDate(event)}`;
    entry.button.dataset.tooltip = `${heading}\n${event.details || ''}`; entry.button.setAttribute('aria-label', `${heading}. ${event.details || ''}`);
    const text = inscriptionText(event);
    if (entry.caption.textContent !== text) {
      entry.caption.textContent = text;
      reletter = true;
    }
  }
  for (const [id, entry] of model.records) if (!active.has(id)) {
    entry.button.remove(); entry.caption.remove(); model.records.delete(id);
    reletter = true;
  }
  if (reletter) model.inscriptions = layoutStoryInscriptions(model.layout);
  if (ribbon.parentElement !== timeline) timeline.appendChild(ribbon);
  const files = [...new Set([...model.layout.panels.map(p => p.atlas.file),
    ...model.borders.map(border => border.file), BOUNDARY_DIVIDER_ATLAS])];
  const missing = files.filter(file => !model.loaded.has(file)); model.loading = missing.length > 0;
  if (missing.length) {
    const generation = ++model.generation;
    Promise.all(missing.map(async file => [file, await loadStoryImage(file)])).then(loaded => {
      if (model.disposed || generation !== model.generation) return;
      loaded.forEach(([file, image]) => model.loaded.set(file, image)); model.loading = false;
      updateStory(ribbon, ribbon.parentElement?.parentElement);
    });
  }
  if (timeline.dataset.zoomMotion !== 'true') updateStory(ribbon, timeline.parentElement);
}

export function updateStory(ribbon, container) {
  const model = models.get(ribbon);
  if (model && container && !model.disposed) paint(model, container);
}
export function disposeStory(ribbon) {
  const model = models.get(ribbon);
  if (model) {
    model.disposed = true;
    model.generation++;
    cancelAnimationFrame(model.raf);
    model.renderer?.dispose(model.texture);
    models.delete(ribbon);
  }
}
