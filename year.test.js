import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize, yearsIn, magazine } from './year.js';

const journal = {
  b: { date: '2027-03-02', title: 'Samgyup ulit', note: 'kasama si Akibaby', who: 'yanna', photos: ['p3'] },
  a: { date: '2027-01-01', title: 'Unang <b>araw</b>', note: '', who: 'alex', photos: ['p1', 'p2'] },
  c: { date: '2027-03-20', title: 'Samgyup at sine', who: 'alex' },
  d: { date: '2028-01-01', title: 'Iba nang taon', note: '', who: 'alex', photos: ['p4'] },
};

test('summary counts only the chosen year, in date order', () => {
  const s = summarize(journal, '2027');
  assert.deepEqual(s.entries.map(e => e.title), ['Unang <b>araw</b>', 'Samgyup ulit', 'Samgyup at sine']);
  assert.equal(s.photos, 3);
  assert.deepEqual(s.months.map(m => [m.name, m.entries.length]), [['January', 1], ['March', 2]]);
  assert.equal(s.busiest.name, 'March');
  assert.deepEqual(s.favorites, [['Samgyup', 2], ['Sine', 1], ['Akibaby', 1]]);
  assert.deepEqual(yearsIn(journal), ['2028', '2027']);
});

test('what people type is shown as text, and an empty year still works', () => {
  assert(!magazine(journal, '2027').includes('<b>araw'));
  assert.equal(summarize(undefined, '2027').busiest, null);
  assert(magazine(undefined, '2027').includes('0 memories'));
});
