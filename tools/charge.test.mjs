import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { buildItemIndex } from '../src/itemIdentity.js';
import { buildResearchIndex } from '../src/researchModel.js';
const yaml = createRequire(import.meta.url)('../vendor/js-yaml.min.js');
const read = (name) => yaml.load(readFileSync(new URL(`../data/${name}.yaml`, import.meta.url), 'utf8'));
const items = buildItemIndex({ scientists: read('scientists'), discoveries: read('discoveries'), conferences: read('conferences'), significantEvents: read('significantevents') });

test('charge route resolves eight sourced stops and seven honest transitions', () => {
  const research = buildResearchIndex(read('relations'), read('trails'), items);
  const trail = research.trailById.get('understanding-charge');
  assert.equal(trail.stops.length, 8);
  const chargeRelations = trail.stops.filter(s => s.relation).map(s => research.relationById.get(s.relation));
  assert.equal(chargeRelations.length, 7);
  assert.equal(chargeRelations.filter(r => r.kind === 'conceptual-bridge').length, 5);
  assert.equal(research.relationById.get('faraday-to-maxwell').kind, 'influence');
  assert.equal(research.relationById.get('maxwell-to-hertz').kind, 'prediction-test');
  const years = trail.stops.map(stop => items.resolve(stop.item).item.year);
  assert.deepEqual(years, [1751, 1785, 1832, 1846, 1873, 1888, 1897, 1913]);
  assert.match(trail.stops[1].dateNote, /printed in 1788/);
  assert.match(trail.stops[2].dateNote, /publication in 1832/);
  assert.match(trail.stops[6].significance, /does not separately determine/);
  assert.equal(items.resolve('discovery:39').key, 'discovery:millikan-oil-drops');
});

test('aether and mathematics trails resolve all sourced stops and typed transitions', () => {
  const research = buildResearchIndex(read('relations'), read('trails'), items);
  const aether = research.trailById.get('aether-to-spacetime');
  assert.equal(aether.stops.length, 10);
  assert.deepEqual(aether.stops.map(s => items.resolve(s.item).item.year), [1690, 1810, 1818, 1851, 1865, 1887, 1895, 1905, 1920, 1951]);
  assert.equal(research.relationById.get('arago-to-fresnel').kind, 'influence');
  assert.equal(research.relationById.get('fresnel-to-fizeau').kind, 'prediction-test');
  assert.equal(research.relationById.get('lorentz-to-einstein-1905').kind, 'competing-theories');

  const math = research.trailById.get('mathematics-of-fields');
  assert.equal(math.stops.length, 9);
  assert.deepEqual(math.stops.map(s => items.resolve(s.item).item.year), [1749, 1827, 1828, 1828, 1868, 1881, 1900, 1909, 1918]);
  assert.equal(research.relationById.get('gauss-to-riemann').kind, 'influence');
  assert.equal(research.relationById.get('minkowski-to-weyl').kind, 'influence');
  assert.equal(research.relationById.size, 24);
});
