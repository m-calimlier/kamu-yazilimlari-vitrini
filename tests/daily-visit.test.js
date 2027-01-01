const test = require('node:test');
const assert = require('node:assert/strict');
const { prepare } = require('../daily-visit');

function storage() {
  const values = new Map();
  return { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value) };
}

test('same browser is counted once per Istanbul calendar day, across new tabs', () => {
  const saved = storage();
  let serial = 0;
  const id = () => `visit-${++serial}`;
  const beforeMidnight = new Date('2026-12-31T20:59:59Z');
  const afterMidnight = new Date('2026-12-31T21:00:00Z');
  const first = prepare(saved, beforeMidnight, id);
  assert.equal(first.counted, false);
  first.markCounted();
  const reload = prepare(saved, beforeMidnight, id);
  assert.equal(reload.counted, true);
  assert.equal(reload.id, first.id);
  const tomorrow = prepare(saved, afterMidnight, id);
  assert.equal(tomorrow.counted, false);
  assert.notEqual(tomorrow.id, first.id);
  first.markCounted();
  assert.equal(prepare(saved, afterMidnight, id).counted, false);
  tomorrow.markCounted();
  assert.equal(prepare(saved, afterMidnight, id).counted, true);
});

test('if storage is blocked, no repeated visits are recorded', () => {
  const blocked = { getItem() { throw new Error('blocked'); } };
  assert.equal(prepare(blocked, new Date(), () => 'id'), null);
});
