// Optional desktop verification. Native Chromium CDP; no npm/build dependency.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, mkdtemp, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, relative, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { assertStorySnapshot, storySnapshotExpression } from './context-audit.mjs';
import { decodePngPixels } from '../png-pixels.mjs';
const sourceRoot = fileURLToPath(new URL('../../', import.meta.url));
const root = resolve(process.argv[2] || sourceRoot);
// These test fixtures live in the checkout even when testing a runtime-only
// package. Their scripts, styles, data and images still come from the package.
const fixtures = new Set(['/tools/prototype/institution-emblems.html', '/tools/prototype/border-audit.js']);
const yaml = createRequire(import.meta.url)(resolve(root, 'vendor/js-yaml.min.js'));
const expectedStoryKeys = yaml.load(await readFile(join(root, 'data/significantevents.yaml'), 'utf8'))
  .map(event => `event:${event.id}`).concat('publication:halley-work-00', 'discovery:discovery-13');
const output = resolve(process.env.PAPERTRAILS_AUDIT_DIR || join(tmpdir(), 'papertrails-prototype-audit'));
await mkdir(output, { recursive: true });
const browser = process.env.PAPERTRAILS_BROWSER || [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/chromium', '/usr/bin/google-chrome'
].find(existsSync);
if (!browser) throw new Error('Set PAPERTRAILS_BROWSER to a Chromium executable');
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const base = fixtures.has(pathname) ? sourceRoot : root;
    const target = resolve(base, `.${pathname.endsWith('/') ? `${pathname}index.html` : pathname}`);
    const rel = relative(base, target);
    if (rel.startsWith('..') || rel.includes(':')) { response.writeHead(403).end(); return; }
    const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.yaml': 'text/yaml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml' }[extname(target)] || 'application/octet-stream';
    const contents = await readFile(target);
    response.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' }); response.end(contents);
  } catch { response.writeHead(404).end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
const profile = await mkdtemp(join(tmpdir(), 'papertrails-browser-'));
const child = spawn(browser, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'], { windowsHide: true, stdio: 'ignore' });
const delay = ms => new Promise(r => setTimeout(r, ms));
let socket;
const pending = new Map(); let sequence = 0;
const errors = [];
try {
  let port;
  for (let i = 0; i < 150; i++) {
    try { port = Number((await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]); break; } catch { await delay(100); }
  }
  if (!port) throw new Error('Chromium did not expose its local debugging endpoint');
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r, reject) => { socket.onopen = r; socket.onerror = reject; });
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const job = pending.get(message.id); if (!job) return;
      pending.delete(message.id); clearTimeout(job.timer);
      if (message.error) job.reject(new Error(JSON.stringify(message.error))); else job.resolve(message.result);
    } else if (message.method === 'Runtime.exceptionThrown') { const error=message.params.exceptionDetails.text + ': ' + (message.params.exceptionDetails.exception?.description || ''); errors.push(error); console.error(`Audit runtime error: ${error}`); }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 30000);
    pending.set(id, { resolve, reject, timer }); socket.send(JSON.stringify({ id, method, params }));
  });
  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  const until = async expression => {
    let lastError;
    for (let i = 0; i < 150; i++) {
      try {
        if (await evaluate(expression)) return;
      } catch (error) {
        lastError = error;
      }
      await delay(100);
    }
    throw new Error(`Page readiness failed: ${expression}${lastError ? ` (${lastError.message})` : ''}`);
  };
  const navigate = async (path, ready = 'document.querySelector("#timeline-loading")?.hidden') => {
    await evaluate('window.__auditStale = true');
    await send('Page.navigate', { url: origin + path });
    await until(`!window.__auditStale && document.readyState !== 'loading' && (${ready})`);
  };
  const viewport = async (width, height) => { await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 1024 }); await delay(150); };
  const screenshot = async name => { const capture = await send('Page.captureScreenshot', { format: 'png' }); await writeFile(join(output, name), Buffer.from(capture.data, 'base64')); };
  // Compare actual painted pixels, rather than accepting a nonempty SVG path
  // that a broken mask could still hide completely. Limit the comparison to
  // the visible path bounds, and leave unrelated page content out of it.
  const relationPixels = async () => {
    await delay(600);
    const region = await evaluate(`(()=>{const rects=[...document.querySelectorAll('.relation-layer path')].map(p=>p.getBoundingClientRect());const view=document.querySelector('#timeline-container').getBoundingClientRect();return {left:Math.max(0,view.left,Math.min(...rects.map(r=>r.left))-2),top:Math.max(0,view.top,Math.min(...rects.map(r=>r.top))-2),right:Math.min(innerWidth,view.right,Math.max(...rects.map(r=>r.right))+2),bottom:Math.min(innerHeight,view.bottom,Math.max(...rects.map(r=>r.bottom))+2)}})()`);
    const capture = async () => decodePngPixels(Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    const visibility = await evaluate(`document.querySelector('.relation-layer').style.visibility`);
    const paint = async visibility => evaluate(`new Promise(resolve=>{document.querySelector('.relation-layer').style.visibility=${JSON.stringify(visibility)};requestAnimationFrame(()=>requestAnimationFrame(resolve))})`);
    try {
      await paint('hidden'); const absent = await capture();
      await paint(visibility); const present = await capture();
      assert.equal(present.width, absent.width); assert.equal(present.height, absent.height);
      let changed = 0;
      for (let y = Math.max(0, Math.floor(region.top)); y < Math.min(present.height, Math.ceil(region.bottom)); y++) {
        for (let x = Math.max(0, Math.floor(region.left)); x < Math.min(present.width, Math.ceil(region.right)); x++) {
          const a = (y * absent.width + x) * absent.channels, b = (y * present.width + x) * present.channels;
          if ([0, 1, 2].some(c => Math.abs(absent.pixels[a+c] - present.pixels[b+c]) > 3)) changed++;
        }
      }
      console.log('Audit: relation painted pixels', changed, region);
      return changed;
    } finally { await paint(visibility); }
  };
  await viewport(1440, 900);
  // Exercise the rendered interaction layer, including the SVG clearance
  // shapes. Pure layout tests cannot catch item lookup selecting an SVG mask
  // instead of the actual button, which breaks hover paths and lifespan y.
  console.log('Audit: hover relations and scientist lifespans');
  for (const theme of ['dark', 'light']) {
    await navigate(`/?relations-audit=${theme}#context=bars&from=1885&to=1925`);
    await evaluate(`(()=>{const style=document.createElement('style');style.id='audit-static-paint';style.textContent='*,*::before,*::after{animation:none!important;transition:none!important}';document.head.appendChild(style)})()`);
    await evaluate(`document.body.classList.toggle('dark-mode', ${theme === 'dark'})`);
    const hover = async selector => {
      const point = await evaluate(`(()=>{const node=document.querySelector(${JSON.stringify(selector)});if(!node)throw new Error('Missing hover target');node.scrollIntoView({block:'nearest',inline:'center'});const r=node.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 10, y: 10 });
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point });
    };
    await hover('.discovery-marker[data-item-key="discovery:discovery-05"]');
    assert.ok(await evaluate(`(()=>{const paths=[...document.querySelectorAll('.relation-layer path')];return paths.length>0&&paths.every(p=>!/(?:NaN|Infinity)/.test(p.getAttribute('d'))&&p.getTotalLength()>0)})()`), `${theme}: milestone hover draws finite visible connectors`);
    assert.ok(await evaluate(`document.querySelector('.scientist-node.is-related,.scientist-cluster.is-related') instanceof HTMLElement`), `${theme}: milestone relates to an actual portrait`);
    assert.ok(await relationPixels() > 20, `${theme}: hover connectors contribute visible rendered pixels`);
    // Negative control: unchanged path geometry with an all-black mask must
    // contribute no pixels. This catches exactly the false pass in #95.
    const backingFill = await evaluate(`document.querySelector('#timeline-indicator-mask > rect').getAttribute('fill')`);
    try {
      await evaluate(`document.querySelector('#timeline-indicator-mask > rect').setAttribute('fill','black')`);
      assert.equal(await relationPixels(), 0, `${theme}: hidden-mask control has no rendered connector pixels`);
    } finally { await evaluate(`document.querySelector('#timeline-indicator-mask > rect').setAttribute('fill',${JSON.stringify(backingFill)})`); }
    await hover('.scientist-node[data-item-key="scientist:planck"]');
    assert.ok(await evaluate(`(()=>{const bar=document.querySelector('.lifespan'),node=document.querySelector('.scientist-node[data-item-key="scientist:planck"]');return bar&&Math.abs(parseFloat(bar.style.top)-(node.offsetTop+node.offsetHeight/2))<1&&bar.querySelector('.lifespan-start').textContent==='1858'&&bar.querySelector('.lifespan-end').textContent==='1947'&&parseFloat(bar.style.width)>0})()`), `${theme}: lifespan sits at the hovered scientist's height with birth/death labels`);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 10, y: 10 });
    assert.equal(await evaluate('document.querySelectorAll(".lifespan,.relation-layer path").length'), 0, `${theme}: leaving clears hover state`);
    await evaluate(`document.querySelector('.discovery-marker[data-item-key="discovery:discovery-05"]').click()`);
    assert.ok(await evaluate(`(()=>{const paths=[...document.querySelectorAll('.relation-layer path')];return !document.querySelector('#detail-panel').hidden&&paths.length>0&&paths.every(p=>!/(?:NaN|Infinity)/.test(p.getAttribute('d'))&&p.getTotalLength()>0)&&document.querySelector('.relation-layer').getAttribute('mask')==='url(#timeline-indicator-mask)'})()`), `${theme}: selected milestone keeps masked relations while other scientists are dimmed`);
    assert.ok(await relationPixels() > 20, `${theme}: selected connectors contribute visible rendered pixels`);
    await evaluate(`document.querySelector('#detail-close').click()`);
    await evaluate(`document.querySelector('#audit-static-paint').remove()`);
  }
  // A decoded image can still be blank, e.g. white ink on white or an SVG
  // sprite without a selected symbol. Sample inside the badge's border.
  console.log('Audit: academic seals');
  const scientists = yaml.load(await readFile(join(root, 'data/scientists.yaml'), 'utf8'));
  const expectedCoats = new Set(Object.values(scientists).flatMap(person =>
    (person.academic_affiliations ?? []).filter(a => a.coat).map(a => a.coat.split('/').pop())));
  await navigate('/tools/prototype/institution-emblems.html', 'document.querySelector(".detail-academic-list li")');
  await evaluate('Promise.all([...document.images].map(image => image.decode()))');
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await evaluate("document.querySelector('#dark').click()");
    const badges = await evaluate(`[...document.querySelectorAll('.detail-academic-coat-image')].map(badge => {
      const { x, y, width, height } = badge.getBoundingClientRect();
      return { name: badge.dataset.coat, x: Math.round(x), y: Math.round(y), width, height };
    })`);
    assert.deepEqual(new Set(badges.map(b => b.name)), expectedCoats);
    assert.equal(badges.length, expectedCoats.size);
    const clip = { x: 0, y: 0, width: 1440, height: await evaluate('document.documentElement.scrollHeight'), scale: 1 };
    const capture = await send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true });
    const png = Buffer.from(capture.data, 'base64');
    await writeFile(join(output, `emblems-${theme}.png`), png);
    const { pixels, channels, width } = decodePngPixels(png);
    for (const badge of badges) {
      const levels = [];
      for (let y = badge.y + 3; y < badge.y + badge.height - 3; y++) {
        for (let x = badge.x + 3; x < badge.x + badge.width - 3; x++) {
          const p = (y * width + x) * channels;
          levels.push(0.3 * pixels[p] + 0.6 * pixels[p + 1] + 0.1 * pixels[p + 2]);
        }
      }
      // Ignore isolated pixels so a speck of ink on an empty tile fails.
      levels.sort((a, b) => a - b);
      assert.ok(levels.at(-31) - levels[30] > 65, `${theme}: visible detail in ${badge.name}`);
    }
  }
  for (const [id, institution] of [['volta', 'Pavia'], ['fatio', 'Geneva'], ['chadwick', 'Liverpool'], ['rutherford', 'Canterbury']]) {
    await navigate(`/?seal-audit=${id}#item=scientist:${id}`);
    const badge = `[...document.querySelectorAll('.detail-academic-list li')].find(li =>
      li.textContent.includes('University of ${institution}'))?.querySelector('.detail-academic-coat-image')`;
    await until(`${badge} != null`);
    await evaluate(`if (!document.body.classList.contains('dark-mode')) document.querySelector('#mode-toggle').click();
      ${badge}.scrollIntoView({block:'center', behavior:'instant'})`);
    await delay(400);
    const clip = await evaluate(`(() => {
      const r = ${badge}.getBoundingClientRect();
      return {x: Math.round(r.x) + 3, y: Math.round(r.y) + 4, width: r.width - 6, height: r.height - 8, scale: 1};
    })()`);
    const capture = await send('Page.captureScreenshot', { format: 'png', clip });
    const { pixels, channels } = decodePngPixels(Buffer.from(capture.data, 'base64'));
    let light = 0, dark = 0;
    for (let p = 1; p < pixels.length; p += channels) {
      if (pixels[p] > 160) light++;
      if (pixels[p] < 100) dark++;
    }
    assert.ok(light > 10 && dark > 10, `${institution}: visible detail inside the seal`);
  }
  console.log('Audit: Halley hover targets milestone rather than concealed tapestry scene');
  await navigate('/?halley-relations-audit=1#context=tapestry&from=1630&to=1740');
  await until('document.querySelector(".tapestry-story")?.dataset.artReady === "true" && document.querySelector(".scientist-node[data-item-key=\\"scientist:halley\\"]")');
  // Trigger a re-render that retains the existing cloth so DOM order and canonical lookup are both exercised.
  await evaluate(`document.querySelector('#zoom-in').click()`);
  await delay(400);
  await until('!document.querySelector("#timeline").dataset.zoomMotion');
  const halleyOrder = await evaluate(`(()=>{const timeline=document.querySelector('#timeline'),marker=timeline.querySelector('.discovery-marker[data-item-key="discovery:discovery-13"]'),ribbon=timeline.querySelector('.tapestry-ribbon');return Boolean(marker&&ribbon&&(marker.compareDocumentPosition(ribbon)&Node.DOCUMENT_POSITION_FOLLOWING))})()`);
  assert.ok(halleyOrder, 'retained tapestry ribbon remains after canonical markers in DOM order');
  const halleyPoint = await evaluate(`(()=>{const node=document.querySelector('.scientist-node[data-item-key="scientist:halley"]'),view=document.querySelector('#timeline-container').getBoundingClientRect(),r=node.getBoundingClientRect();if(r.left<view.left||r.right>view.right)throw new Error('Halley portrait is outside viewport');return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 10, y: 10 });
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...halleyPoint });
  const halleyHover = await evaluate(`(()=>{const halley=document.querySelector('.scientist-node[data-item-key="scientist:halley"]'),pub=document.querySelector('.publication[data-item-key="publication:halley-work-00"]'),marker=document.querySelector('.discovery-marker[data-item-key="discovery:discovery-13"]'),scene=document.querySelector('.tapestry-scene[data-item-key="discovery:discovery-13"]'),paths=[...document.querySelectorAll('.relation-layer path')];const path=paths[0];const match=path?.getAttribute('d')?.match(/M([\\d.-]+)\\s+([\\d.-]+)\\s+Q[\\d.-]+\\s+[\\d.-]+\\s+([\\d.-]+)\\s+([\\d.-]+)/);return {count:paths.length,sceneHidden:!scene?.querySelector('.tapestry-story-hit'),pubRelated:Boolean(pub?.classList.contains('is-related')),markerRelated:Boolean(marker?.classList.contains('is-related')),sceneRelated:Boolean(scene?.classList.contains('is-related')),fromX:match?Number(match[1]):NaN,toX:match?Number(match[3]):NaN,toY:match?Number(match[4]):NaN,halleyX:halley.offsetLeft+halley.offsetWidth/2,markerX:marker.offsetLeft+marker.offsetWidth/2,markerY:marker.offsetTop+marker.offsetHeight/2}})()`);
  assert.ok(halleyHover.sceneHidden, '1758 comet scene is off-screen during Halley hover check');
  assert.equal(halleyHover.count, 1, 'Halley hover draws one discovery connector');
  assert.ok(halleyHover.pubRelated, 'Halley hover highlights the 1705 publication marker');
  assert.ok(halleyHover.markerRelated && !halleyHover.sceneRelated, 'Halley hover highlights the 1758 discovery marker rather than its tapestry scene');
  assert.ok(halleyHover.toX > halleyHover.fromX && Math.abs(halleyHover.toX - halleyHover.markerX) < 1 && Math.abs(halleyHover.toY - halleyHover.markerY) < 1, 'Halley discovery connector terminates on the 1758 milestone to the right');
  // When discoveries are hidden and the 1758 comet scene is off-screen, no fallback connector may shoot to the viewport edge.
  await evaluate(`document.querySelector('#discoveriesToggle').click()`);
  await until('!document.querySelector(".discovery-marker")');
  const halleyHiddenPoint = await evaluate(`(()=>{const node=document.querySelector('.scientist-node[data-item-key="scientist:halley"]');const r=node.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 10, y: 10 });
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...halleyHiddenPoint });
  assert.equal(await evaluate(`document.querySelectorAll('.relation-layer path').length`), 0, 'Halley hover does not draw a connector to an off-screen concealed tapestry scene');
  await evaluate(`document.querySelector('#discoveriesToggle').click()`);
  console.log('Audit: experimental profiles with partial or unknown life dates');
  for (const [id, name, year, discoveryId] of [
    ['retherford', 'Robert Curtis Retherford', 1947, 'discovery-33'],
    ['roger', 'Gérard Roger', 1982, 'discovery-36']
  ]) {
    for (const theme of ['dark', 'light']) {
      await navigate(`/?experimental-audit=${id}-${theme}#context=tapestry&from=${year - 8}&to=${year + 8}&item=scientist:${id}`);
      await until(`document.querySelector('.scientist-node[data-item-key="scientist:${id}"]') && document.querySelector('#detail-panel h2')?.textContent === ${JSON.stringify(name)}`);
      await evaluate(`document.body.classList.toggle('dark-mode', ${theme === 'dark'})`);
      assert.ok(await evaluate(`(()=>{const paths=[...document.querySelectorAll('.relation-layer path')];return paths.length>0&&paths.every(p=>!/(?:NaN|Infinity)/.test(p.getAttribute('d'))&&p.getTotalLength()>0)})()`), `${theme}: ${id} profile keeps finite discovery connectors`);
      assert.equal(await evaluate(`document.querySelector('#detail-panel').textContent.includes('aged ')`), false, 'Partial or unknown dates do not invent an exact age');
      if (id === 'retherford') {
        assert.ok(await evaluate(`document.querySelector('#detail-identity').textContent.includes('1912–1981') && document.querySelector('.lifespan-start')?.textContent === '1912' && document.querySelector('.lifespan-end')?.textContent === '1981'`), 'Year-only lifespan remains available');
      } else {
        assert.ok(await evaluate(`document.querySelector('#detail-identity').hidden && !document.querySelector('.lifespan') && !document.querySelector('#detail-panel').textContent.includes('Born ')`), 'Unknown personal dates do not imply a lifespan, birth year or living status');
      }
      await navigate(`/?experimental-link=${id}-${theme}#context=tapestry&from=${year - 8}&to=${year + 8}&item=discovery:${discoveryId}`);
      await until(`document.querySelector('#detail-panel button[aria-label^="Open scientist profile for ${name},"]')`);
      await evaluate(`document.querySelector('#detail-panel button[aria-label^="Open scientist profile for ${name},"]').click()`);
      await until(`document.querySelector('#detail-panel h2')?.textContent === ${JSON.stringify(name)}`);
    }
    for (const [index, doi] of id === 'retherford'
      ? [[0, '10.1103/PhysRev.72.241'], [1, '10.1103/PhysRev.79.549']]
      : [[0, '10.1103/PhysRevLett.49.91'], [1, '10.1103/PhysRevLett.49.1804']]) {
      await navigate(`/?experimental-paper=${id}-${index}#context=tapestry&from=${year - 8}&to=${year + 8}&item=publication:${id}-work-0${index}`);
      await until(`document.querySelector('#detail-panel h2') && !document.querySelector('#detail-panel').hidden`);
      assert.ok(await evaluate(`Array.from(document.querySelectorAll('#detail-panel a')).some(a=>a.href === ${JSON.stringify(`https://doi.org/${doi}`)})`), 'New publication card exposes the verified DOI');
      assert.ok(await evaluate(`Array.from(document.querySelectorAll('#detail-panel a')).some(a=>a.href === ${JSON.stringify(`https://link.aps.org/doi/${doi}`)})`), 'New publication card exposes the original APS source');
    }
  }
  console.log('Audit: scientists without listed publications');
  for (const [id, name, year, discoveryId] of [
    ['lilius', 'Aloysius Lilius', 1582, 'discovery-04'],
    ['palitzsch', 'Johann Georg Palitzsch', 1758, 'discovery-13']
  ]) {
    for (const scale of ['linear', 'density']) {
      await navigate(`/?paperless-audit=${id}-${scale}#context=tapestry&scale=${scale}&from=${year - 8}&to=${year + 8}&item=scientist:${id}`);
      await until(`document.querySelector('.scientist-node[data-item-key="scientist:${id}"]') && document.querySelector('#detail-panel h2')?.textContent === ${JSON.stringify(name)}`);
      assert.ok(await evaluate(`document.querySelector('#detail-panel').textContent.includes('No publications are represented on this timeline yet.')`), 'Paperless profile does not fabricate publication rows');
      const position = await evaluate(`(async()=>{const {yearToX}=await import('./src/timeScale.js?v=3');const node=document.querySelector('.scientist-node[data-item-key="scientist:${id}"]'),line=document.querySelector('.scientist-link[data-scientist-id="${id}"]'),timeline=document.querySelector('#timeline');return {tooltip:node.dataset.tooltip,anchorX:Number(line.getAttribute('x2')),expectedX:yearToX(${year},timeline.offsetWidth),finite:!/(?:NaN|Infinity)/.test(line.outerHTML)}})()`);
      assert.ok(position.tooltip.includes(`linked discovery ${year}`), 'Tooltip identifies the genuine anchor');
      assert.ok(position.finite && Math.abs(position.anchorX - position.expectedX) < 1, `${scale}: paperless portrait connects to its discovery year`);
      if (id === 'lilius') {
        assert.ok(await evaluate(`document.querySelector('#detail-panel').textContent.includes('c. 1510–c. 1576')`), 'Approximate dates remain qualified');
        assert.ok(await evaluate(`!document.querySelector('#detail-panel').textContent.includes('aged ')`), 'No exact age is invented');
      }
      await evaluate(`document.querySelector('.scientist-node[data-item-key="scientist:${id}"]').focus()`);
      await until('document.querySelector(".lifespan") && document.querySelector(".relation-layer path")');
      assert.ok(await evaluate(`[...document.querySelectorAll('.relation-layer path')].every(p=>!/(?:NaN|Infinity)/.test(p.getAttribute('d'))&&p.getTotalLength()>0)`), 'Paperless hover/focus relations remain visible');
      await navigate(`/?paperless-link=${id}-${scale}#context=tapestry&scale=${scale}&from=1900&to=1920&item=discovery:${discoveryId}`);
      await evaluate(`[...document.querySelectorAll('#detail-panel button[aria-label^="Open scientist profile"]')].find(b=>b.textContent.includes(${JSON.stringify(name)})).click()`);
      await until(`document.querySelector('#detail-panel h2')?.textContent===${JSON.stringify(name)} && document.querySelector('.scientist-node[data-item-key="scientist:${id}"]') && !document.querySelector('#timeline').dataset.zoomMotion`);
      const visible = await evaluate(`(()=>{const node=document.querySelector('.scientist-node[data-item-key="scientist:${id}"]'),viewport=document.querySelector('#timeline-container');const r=node.getBoundingClientRect(),v=viewport.getBoundingClientRect();return r.right>v.left&&r.left<v.right})()`);
      if (!visible) await until(`(()=>{const node=document.querySelector('.scientist-node[data-item-key="scientist:${id}"]'),viewport=document.querySelector('#timeline-container');const r=node.getBoundingClientRect(),v=viewport.getBoundingClientRect();return r.right>v.left&&r.left<v.right})()`);
    }
  }
  console.log('Audit: milestone border selection');
  for (const [id, from, to, title, source] of [
    ['founding-scientific-academies', 1650, 1675, 'Founding of Scientific Academies', 'royalsociety.org'],
    ['first-camera-photograph', 1815, 1835, 'First Surviving Camera Photograph', 'www.hrc.utexas.edu'],
    ['kodachrome-colour-film', 1925, 1940, 'Kodachrome Colour Film Introduced', 'www.kodak.com']
  ]) {
    await navigate(`/?photography-audit=${id}#context=tapestry&from=${from}&to=${to}`);
    await until('document.querySelector(".tapestry-ribbon")?.dataset.artReady === "true"');
    const point = await evaluate(`(()=>{const hit=document.querySelector('.tapestry-border-target[data-item-key="discovery:${id}"] .tapestry-story-hit');if(!hit)throw new Error('Missing visible photography motif');const r=hit.getBoundingClientRect();if(r.width<=0||r.height<=0||!document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.tapestry-border-target'))throw new Error('Photography motif is obscured');return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    await screenshot(`${id}-border.png`);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
    await until(`document.querySelector('#detail-title')?.textContent === ${JSON.stringify(title)}`);
    assert.ok(await evaluate(`[...document.querySelectorAll('#detail-panel a')].some(a=>new URL(a.href).hostname===${JSON.stringify(source)})`), `${id}: border selection opens its sourced milestone`);
  }
  await send('Network.setBlockedURLs', { urls: ['*landscape-b-early.png', '*landscape-b-revolutions.png', '*landscape-b-modern.png', '*landscape-b-context-chapters.png', '*landscape-b-winter-eras.png', '*landscape-b-context-science.png'] });
  await navigate('/?fallback=1#context=landscape');
  await until('document.querySelectorAll(".tapestry-scene[data-art-rendered=true]").length > 0 && [...document.querySelectorAll(".tapestry-scene[data-art-rendered=true]")].every(e => e.dataset.artFallback === "original")');
  assert.equal(await evaluate('document.querySelectorAll(".tapestry-thread").length'), 28);
  await until('document.querySelector(".tapestry-ribbon")?.dataset.artReady === "true"');
  assert.equal(await evaluate('document.querySelectorAll(".tapestry-ribbon").length'), 1);
  assert.equal(await evaluate('document.querySelector(".tapestry-ribbon").parentElement.id'), 'timeline');
  assert.equal(await evaluate('document.querySelectorAll(".tapestry-scene[data-art-rendered=true]").length'), 28);
  assert.ok(await evaluate('[...document.querySelectorAll(".tapestry-cloth-face")].length > 21 && [...document.querySelectorAll(".tapestry-cloth-face")].every(face => face.style.backgroundImage && face.querySelector("svg").style.display === "none")'));
  await send('Network.setBlockedURLs', { urls: [] });
  // Canvas textures and SVG source material are separate recovery paths. Force
  // the latter here so its quiet-scene contract cannot be hidden by a healthy
  // raster render.
  const fallbackScript = await send('Page.addScriptToEvaluateOnNewDocument', { source: 'HTMLCanvasElement.prototype.toBlob = function (callback) { callback(null); };' });
  try {
    await navigate('/?svg-fallback=1#context=landscape');
    await until('document.querySelector(".tapestry-ribbon")?.dataset.artReady === "fallback"');
    assert.ok(await evaluate('document.querySelectorAll("[data-quiet-scene]").length > 0'));
  } finally {
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: fallbackScript.identifier });
  }
  await send('Network.setBlockedURLs', { urls: ['*bayeux-*.webp', '*scientific-borders-*.webp'] });
  await navigate('/?story-fallback=1#context=tapestry');
  await until('document.querySelector(".tapestry-story")?.dataset.artReady === "true"');
  const recoveredStory = await evaluate(storySnapshotExpression);
  assertStorySnapshot(recoveredStory, expectedStoryKeys);
  assert.ok(recoveredStory.visibleKeys.length > 0, 'PNG recovery renders visible subjects');
  assert.equal(await evaluate(`new Set(performance.getEntriesByType('resource').filter(e=>/-threads\\.png(?:\\?|$)/.test(e.name)).map(e=>e.name)).size`), 17);
  await send('Network.setBlockedURLs', { urls: [] });
  console.log('Audit: travelling folds, retained canvas and 2D fallback');
  await navigate('/?edge-pull=1#context=tapestry&scale=linear&from=1790&to=1870');
  await until('document.querySelector(".tapestry-story")?.dataset.artReady === "true"');
  const hasWebGL = await evaluate("Boolean(document.createElement('canvas').getContext('webgl'))");
  if (hasWebGL) {
    assert.equal(await evaluate('document.querySelector(".tapestry-story").dataset.cloth'), 'edge-pull');
    await evaluate(`window.__cloth = document.querySelector('.tapestry-story-canvas');
      window.__year = Number(__cloth.parentElement.dataset.cameraYear);
      document.querySelector('#timeline-container').dispatchEvent(new WheelEvent('wheel', {deltaX: 140, cancelable: true}));`);
    await until('Number(__cloth.parentElement.dataset.cameraYear) > __year');
    await delay(500);
    assert.ok(await evaluate(`__cloth.isConnected && __cloth.getContext('webgl').getError() === 0
      && document.querySelector('.tapestry-scene .tapestry-story-hit') !== null`));
    await screenshot('edge-pull.png');
  }
  const noGL = await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    const originalContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return type === 'webgl' ? null : originalContext.call(this, type, ...args);
    };` });
  try {
    await navigate('/?no-gl=1#context=tapestry&from=1790&to=1870');
    await until('document.querySelector(".tapestry-story")?.dataset.artReady === "true"');
    assert.equal(await evaluate('document.querySelector(".tapestry-story").dataset.cloth'), 'canvas');
    assert.ok((await evaluate(storySnapshotExpression)).visibleKeys.length > 0);
    // The first nineteenth-century ribbon has unequal gaps in its two red
    // rails. Check actual painted pixels at this join on fully opened cloth.
    await navigate('/?border-join=1#context=tapestry&scale=linear&from=1787&to=1806');
    await until('document.querySelector(".tapestry-story")?.dataset.artReady === "true"');
    await screenshot('tapestry-border-join.png');
    const gaps = await evaluate(`(async () => {
      const { layoutScientificBorder, scientificBorderFrame } = await import('/src/scientificBorders.js');
      const { layoutStory } = await import('/src/storyLayout.js');
      const canvas = document.querySelector('.tapestry-story-canvas');
      const { cameraX, foldOpen } = canvas.parentElement.dataset;
      if (Number(foldOpen) !== 1) throw Error('Expected flat cloth');
      const { artHeight, borderHeight } = scientificBorderFrame(canvas.height);
      const ribbons = layoutScientificBorder(layoutStory([], canvas.width, artHeight));
      const seam = ribbons.find(r => r.id === 'nineteenth-0').sourceX - Number(cameraX);
      const pixels = canvas.getContext('2d').getImageData(Math.floor(seam) - 40, 0, 80, Math.ceil(borderHeight));
      const gaps = [];
      for (let x = 0; x < pixels.width; x++) {
        for (const y of [0, pixels.height - 6]) {
          const start = (y * pixels.width + x) * 4;
          const red = Array.from({length: 6}, (_, dy) => {
            const i = start + dy * pixels.width * 4;
            return pixels.data[i] - pixels.data[i + 1];
          });
          if (Math.max(...red) < 22) gaps.push({ x, y });
        }
      }
      return gaps;
    })()`);
    assert.deepEqual(gaps, [], 'continuous upper and lower red threads at the border join');
  } finally {
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: noGL.identifier });
  }
  for (const [height, format] of [[126, 'png'], [255, 'webp']]) {
    const borders = await evaluate(`import('/tools/prototype/border-audit.js').then(m => m.auditBorderJoins(${height}, '${format}'))`);
    await writeFile(join(output, `tapestry-border-joins-${height}.png`), Buffer.from(borders.sheet, 'base64'));
    assert.equal(borders.joins, 94);
    assert.deepEqual(borders.gaps, [], `continuous stitching at all scientific border joins (${height}px, ${format})`);
  }
  await navigate('/');
  assert.ok(await evaluate('document.querySelectorAll(".publication").length > 100'));
  await evaluate(`document.querySelector('#zoom-in').click();history.replaceState(null,'',location.pathname+'#context=bars');dispatchEvent(new PopStateEvent('popstate'));window.__auditRestoredRange=document.querySelector('.zoom-level').textContent;`);
  await delay(550);
  assert.equal(await evaluate(`document.querySelector('.zoom-level').textContent`), await evaluate('window.__auditRestoredRange'));
  // Landscape retains fixed pleated material; Tapestry composes a continuous story.
  for (const style of ['landscape', 'tapestry']) {
    console.log(`Audit: ${style} cloth and route`);
    await navigate(`/?style-audit=${style}#context=${style}&scale=linear`);
    assert.equal(await evaluate('document.querySelector("#tapestryToggle").dataset.contextMode'), style);
    await until('document.querySelector(".tapestry-ribbon")?.dataset.artReady==="true" || document.querySelector(".tapestry-ribbon")?.dataset.artReady==="fallback"');
    if (style === 'tapestry') {
      const overviewStory = await evaluate(storySnapshotExpression);
      assertStorySnapshot(overviewStory, expectedStoryKeys);
      assert.ok(await evaluate('[...document.querySelectorAll(".tapestry-story .tapestry-caption")].every(e => e.lang === "la" && !/\\d/.test(e.textContent))'));
      assert.equal(await evaluate('document.querySelectorAll(".tapestry-thread,.tapestry-cloth-face").length'), 0);
      await evaluate(`window.__auditOverviewRange=document.querySelector('.zoom-level').textContent;window.__auditStoryDates=[...document.querySelectorAll('.tapestry-scene')].map(e=>[e.dataset.startYear,e.dataset.endYear]);`);
      await evaluate(`const slider=document.querySelector('#zoom-slider');slider.value=slider.max;slider.dispatchEvent(new Event('input',{bubbles:true}));`);
      // Close zoom can show fewer subjects than overview. Verify actual fold
      // completion and usable exposed hits, not a viewport-dependent count gain.
      await until(`!document.querySelector('#pan-later').disabled && document.querySelectorAll('.tapestry-story-hit').length>0`);
      await until(`document.querySelector('.tapestry-story')?.dataset.foldOpen === '1'`);
      assertStorySnapshot(await evaluate(storySnapshotExpression), expectedStoryKeys, overviewStory);
      assert.ok(await evaluate(`JSON.stringify(window.__auditStoryDates)===JSON.stringify([...document.querySelectorAll('.tapestry-scene')].map(e=>[e.dataset.startYear,e.dataset.endYear]))`));
      assert.ok(await evaluate(`document.querySelector('.tapestry-story-canvas').width<=document.querySelector('#timeline-container').clientWidth*2+2`));
      await evaluate(`window.__auditStoryRange=document.querySelector('.zoom-level').textContent;document.querySelector('#pan-later').click();`);
      await until(`document.querySelector('.zoom-level').textContent!==window.__auditStoryRange`);
      assertStorySnapshot(await evaluate(storySnapshotExpression), expectedStoryKeys, overviewStory);
      await screenshot('tapestry-story-detail.png');
      await evaluate(`document.querySelector('#fit-view').click()`);
      await until(`document.querySelector('.zoom-level').textContent===window.__auditOverviewRange`);
      await until(`document.querySelector('.tapestry-story')?.dataset.foldOpen === '0'`);
      assertStorySnapshot(await evaluate(storySnapshotExpression), expectedStoryKeys, overviewStory);
      continue;
    }
    assert.equal(await evaluate('document.querySelector(".tapestry-ribbon").dataset.artReady'), 'true');
    assert.match(await evaluate('document.querySelector(".tapestry-caption-date").textContent'), /1400/);
    assert.ok(await evaluate(`[...document.querySelectorAll('.tapestry-caption:not([hidden])')].every(e=>e.scrollWidth<=e.clientWidth+1 && getComputedStyle(e).textOverflow!=='ellipsis')`));
    assert.equal(await evaluate(`document.querySelectorAll('.tapestry-caption:not([hidden])').length`), await evaluate(`[...document.querySelectorAll('.context-label-leader')].filter(e=>e.style.display!=='none').length`));
    await evaluate(`window.__auditClothFaces=[...document.querySelectorAll('.tapestry-cloth-face')];window.__auditDates=[...document.querySelectorAll('.tapestry-thread')].map(e=>[e.dataset.startYear,e.dataset.endYear]);window.__auditArtHeight=document.querySelector('.tapestry-scene').clientHeight;window.__auditSourceBoxes=[...document.querySelectorAll('.tapestry-definitions svg[viewBox],.tapestry-cloth-face svg')].map(e=>e.getAttribute('viewBox'));`);
    assert.ok(await evaluate('window.__auditClothFaces.length > 21'));
    assert.ok(await evaluate(`window.__auditClothFaces.every(e=>{const m=new DOMMatrixReadOnly(getComputedStyle(e).transform);return m.a===1&&m.d===1})`));
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    const previousZoom = await evaluate('document.querySelector("#zoom-slider").value');
    const previousRange = await evaluate('document.querySelector(".zoom-level").textContent');
    await evaluate(`const slider=document.querySelector('#zoom-slider');slider.value=slider.max;slider.dispatchEvent(new Event('input',{bubbles:true}));`);
    await until(`document.querySelector('.zoom-level').textContent!==${JSON.stringify(previousRange)} && !document.querySelector('#pan-later').disabled`);
    await until(`[...document.querySelectorAll('.tapestry-scene')].every(scene => scene.dataset.foldOpen === '1.0000')`);
    assert.ok(await evaluate(`[...document.querySelectorAll('.tapestry-cloth-face')].every(face => {const m=new DOMMatrixReadOnly(getComputedStyle(face).transform);return Number(face.style.getPropertyValue('--fold-shade') || 0)===0 && m.a===1 && m.d===1 && Math.abs(Number(face.dataset.exposedWidth)-parseFloat(face.style.width))<.001})`));
    assert.ok(await evaluate('JSON.stringify(window.__auditDates)===JSON.stringify([...document.querySelectorAll(".tapestry-thread")].map(e=>[e.dataset.startYear,e.dataset.endYear]))'));
    assert.ok(await evaluate(`[...document.querySelectorAll('.tapestry-definitions image')].every(image=>{const m=image.getCTM();return Math.abs(m.a-m.d)<1e-7})`));
    assert.ok(await evaluate(`(()=>{const a=document.querySelector('[data-item-key="event:event-20"]'),b=document.querySelector('[data-item-key="event:event-16"]');return Math.abs(b.getBoundingClientRect().width/a.getBoundingClientRect().width-4)<.01})()`));
    assert.equal(await evaluate(`document.querySelector('.tapestry-ribbon').dataset.zoomLimit`), '32');
    await evaluate(`window.__auditFixedCloth=[...document.querySelectorAll('.tapestry-scene')].map(e=>[e.style.left,e.style.width]);`);
    const from = await evaluate(`document.querySelector('.zoom-level').textContent`);
    await evaluate(`document.querySelector('#pan-later').click()`);
    await until(`document.querySelector('.zoom-level').textContent!==${JSON.stringify(from)}`);
    assert.notEqual(await evaluate(`document.querySelector('.zoom-level').textContent`), from);
    assert.ok(await evaluate(`JSON.stringify(window.__auditFixedCloth)===JSON.stringify([...document.querySelectorAll('.tapestry-scene')].map(e=>[e.style.left,e.style.width]))`));
    await evaluate(`document.querySelector('#pan-earlier').click();document.querySelector('#zoom-slider').value=${JSON.stringify(previousZoom)};document.querySelector('#zoom-slider').dispatchEvent(new Event('input',{bubbles:true}));`);
    await send('Emulation.setEmulatedMedia', { features: [] });
  }
  const sharedContextTop = await evaluate(`document.querySelector('.timeline-frame').style.getPropertyValue('--context-top')`);
  for (const mode of ['bars', 'landscape', 'tapestry']) {
    await evaluate('document.querySelector("#tapestryToggle").click()');
    assert.equal(await evaluate('document.querySelector("#tapestryToggle").dataset.contextMode'), mode);
    assert.equal(await evaluate(`document.querySelector('.timeline-frame').style.getPropertyValue('--context-top')`), sharedContextTop);
    assert.equal(await evaluate('Boolean(document.querySelector(".tapestry-ribbon"))'), mode !== 'bars');
    if (mode === 'bars') assert.equal(await evaluate('document.querySelectorAll(".event-band").length'), 28);
  }
  await navigate('/?style-audit=complete#context=landscape');
  await evaluate('document.querySelector("#trail-select").value="understanding-charge";document.querySelector("#trail-select").dispatchEvent(new Event("change"));');
  assert.equal(await evaluate('document.querySelectorAll("[data-trail-stop]").length'), 8);
  assert.ok(await evaluate('document.querySelectorAll(".scientist-node, .scientist-cluster").length > 0'));
  assert.equal(await evaluate('document.querySelectorAll(".scientist-photo").length'), 0);
  console.log('Audit: trail interactions');
  await screenshot('trail-dark.png');
  await evaluate('document.querySelector("#trail-next").focus()');
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', text: '\r', unmodifiedText: '\r', windowsVirtualKeyCode: 13 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  assert.equal(await evaluate('document.querySelector("#trail-progress").textContent'), '2 / 8');
  const target = await evaluate(`(()=>{const r=document.querySelector('[data-trail-stop=signs]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...target, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...target, button: 'left', clickCount: 1 });
  assert.equal(await evaluate('document.querySelector("#trail-progress").textContent'), '1 / 8');
  const visited = await evaluate(`(()=>{let seen=[];for(let i=0;i<8;i++){seen.push({progress:document.querySelector('#trail-progress').textContent,title:document.querySelector('#trail-content h2').textContent,stop:document.querySelector('[aria-current=step]').dataset.trailStop});document.querySelector('#trail-next').click();}return seen})()`);
  assert.deepEqual(visited.map(s => s.stop), ['signs', 'force', 'induction', 'light', 'field', 'waves', 'carrier', 'unit']);
  assert.ok(await evaluate('document.querySelector("#trail-next").disabled'));
  await evaluate('document.querySelector("#fit-view").click()');
  assert.ok(await evaluate(`(()=>{const view=document.querySelector('#timeline-container').getBoundingClientRect();return [...document.querySelectorAll('[data-trail-stop]')].every(node=>{const r=node.getBoundingClientRect();return r.left>=view.left-1 && r.right<=view.right+1 && r.top>=view.top-1})})()`));
  await evaluate('document.querySelector(".trail-evidence").open=true;document.querySelector("#trail-close").click()');
  assert.ok(await evaluate('document.querySelector("#trail-panel").hidden && document.querySelectorAll("[data-trail-stop]").length===8'));
  await evaluate('document.querySelector("#trail-explain").click();document.querySelector("#trail-overview").click();document.querySelector("#mode-toggle").click()');
  await delay(150); await screenshot('trail-light.png');
  // The selected stop and explanation survive a shared URL and page reload.
  await evaluate('document.querySelector("[data-trail-stop=induction]").click()');
  const hash = await evaluate('location.hash');
  await navigate(`/?shared=1${hash}`);
  assert.equal(await evaluate('document.querySelector("[aria-current=step]").dataset.trailStop'), 'induction');
  assert.match(await evaluate('document.querySelector(".trail-date-note").textContent'), /1831.*1832/);
  await evaluate('document.querySelector("#trail-content > button").click()'); await delay(200);
  assert.match(await evaluate('document.querySelector("#detail-title").textContent'), /Series I/);
  assert.match(await evaluate('document.querySelector("#detail-panel").textContent'), /1832/);
  await navigate('/?legacy=1#item=publication:deBroglie:0');
  assert.match(await evaluate('document.querySelector("#detail-title").textContent'), /Recherches sur la théorie des quanta/);
  await navigate('/?phone=1#from=1731&to=1933&trail=understanding-charge&stop=carrier&explain=1');
  await viewport(390, 844);
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
  assert.equal(await evaluate('document.querySelector("#trail-progress").textContent'), '7 / 8');
  await screenshot('trail-phone.png');
  await viewport(1440, 900);
  console.log('Audit: printable trail');
  await navigate('/print-trail.html?trail=understanding-charge', 'document.querySelector("#print-content")?.dataset.ready==="true"');
  assert.equal(await evaluate('document.querySelectorAll("article").length'), 8);
  assert.equal(await evaluate('document.querySelectorAll(".trail-sources a").length'), 27);
  const pdf = await send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true });
  await writeFile(join(output, 'charge-handout.pdf'), Buffer.from(pdf.data, 'base64'));
  await navigate('/print-trail.html?trail=missing', 'document.querySelector("#print-content [role=alert]")');
  assert.ok(await evaluate('document.querySelector("#print").disabled'));
  assert.deepEqual(errors, []);
  await writeFile(join(output, 'audit.json'), JSON.stringify({ at: new Date().toISOString(), visited, errors, result: 'passed' }, null, 2));
  console.log(`Browser audit passed; artifacts: ${output}`);
} finally {
  socket?.close(); server.close(); child.kill();
}
