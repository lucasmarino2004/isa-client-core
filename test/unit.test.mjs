import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMap, normalizeSteps, focusIndex, downloadArchitecturePng } from '../core.js';

test('normalization copies data and keeps only the documented public fields', () => {
  const input = [{ id: 'scan', label: 'Scan', extra: 42 }];
  const steps = normalizeSteps(input);
  input[0].label = 'Renamed';
  assert.deepEqual(steps, [{ id: 'scan', label: 'Scan', description: '' }]);
  assert(Object.isFrozen(steps) && Object.isFrozen(steps[0]));
});

test('IDs and labels can contain Unicode, spaces and punctuation', () => {
  const step = { id: '¿paso 1?', label: 'Revisión', description: 'Última versión' };
  assert.deepEqual(normalizeSteps([step]), [step]);
});

test('sparse lists, invalid values and missing identifiers are rejected', () => {
  for (const steps of [null, {}, [], Array(1), [null], [{ id: '', label: 'X' }],
    [{ id: 'x', label: ' ' }], [{ id: 42, label: 'X' }], [{ id: 'x', label: 'X', description: 2 }]]) {
    assert.throws(() => normalizeSteps(steps), TypeError);
  }
});

test('duplicates cannot silently overwrite an existing step', () => {
  assert.throws(() => normalizeSteps([{ id: 'x', label: 'Read' }, { id: 'x', label: 'Write' }]), /Duplicate/);
});

test('arrow keys stop at the boundaries and Home and End jump', () => {
  assert.equal(focusIndex('ArrowLeft', 0, 3), 0);
  assert.equal(focusIndex('ArrowRight', 2, 3), 2);
  assert.equal(focusIndex('Home', 1, 3), 0);
  assert.equal(focusIndex('End', 0, 3), 2);
  assert.equal(focusIndex('ArrowRight', 0, 1), 0);
});

test('RTL reverses horizontal navigation without changing vertical movement', () => {
  assert.equal(focusIndex('ArrowLeft', 1, 3, true), 2);
  assert.equal(focusIndex('ArrowRight', 1, 3, true), 0);
  assert.equal(focusIndex('ArrowDown', 1, 3, true), 2);
  assert.equal(focusIndex('ArrowUp', 1, 3, true), 0);
  assert.equal(focusIndex('Tab', 1, 3), null);
});

test('invalid focus positions never produce an index', () => {
  for (const [current, count] of [[0, 0], [-1, 1], [3, 3], [0.5, 1], [0, NaN]]) {
    assert.throws(() => focusIndex('Home', current, count), RangeError);
  }
});

test('mounting a map will not overwrite host content', () => {
  assert.throws(() => createMap(null), TypeError);
  assert.throws(() => createMap({ nodeType: 1, childNodes: [{}] }), /empty/);
});

test('the download helper rejects missing, empty or mislabeled data before touching the DOM', () => {
  const empty = new Blob([], { type: 'image/png' });
  for (const blob of [null, empty, new Blob(['x'], { type: 'text/plain' })]) {
    assert.throws(() => downloadArchitecturePng({ blob, filename: 'map.png' }), /blob/);
  }
});

test('PNG filenames must be simple file names', () => {
  const blob = new Blob(['fixture'], { type: 'image/png' });
  for (const filename of ['map.jpg', 'folder/map.png', 'folder\\map.png', '.png', 'x\n.png']) {
    assert.throws(() => downloadArchitecturePng({ blob, filename }), /filename/);
  }
});
