import test from 'node:test';
import assert from 'node:assert/strict';
import { due, dayOf, dateOf, monthly, summary, planFor, switchDay, applyOp, investTotals } from './plan.js';

const sum = (plan, who) => { let t = 0; for (let d = 1; d <= 365; d++) t += due(plan, d)[who] || 0; return t; };

test('plan A uses every envelope once and splits evenly', () => {
  const all = [];
  for (let d = 1; d <= 365; d++) all.push(...Object.values(due('A', d)));
  assert.deepEqual(all.sort((a, b) => a - b), Array.from({ length: 365 }, (_, i) => i + 1));
  assert.equal(sum('A', 'alex'), 33398);
  assert.equal(sum('A', 'yanna'), 33397);
  assert.deepEqual([1, 2, 3, 4].map(d => due('A', d)), [{ alex: 1 }, { yanna: 365 }, { yanna: 2 }, { alex: 364 }]);
});

test('plan B is a full 66,795 each', () => {
  assert.equal(sum('B', 'alex'), 66795);
  assert.equal(sum('B', 'yanna'), 66795);
});

test('calendar and monthly breakdown', () => {
  assert.equal(dayOf(new Date(2026, 11, 31, 23, 59)), 0);
  assert.equal(dayOf(new Date(2027, 0, 1)), 1);
  assert.equal(dayOf(new Date(2027, 11, 31, 23, 59)), 365);
  assert.equal(dayOf(dateOf(200)), 200);
  assert.deepEqual(monthly({})[0], { alex: 2570, yanna: 2936 });
  assert.deepEqual(monthly({ plans: { d1: 'B' } })[11], { alex: 10850, yanna: 496 });
});

test('switching plans leaves past days and payments alone', () => {
  const room = { plans: { d10: 'B' }, ticks: { '9-alex': 5 } };
  assert.equal(planFor(room, 9), 'A');
  assert.equal(planFor(room, 10), 'B');
  assert.equal(switchDay(room, 9), 10);
  assert.equal(switchDay(room, 0), 1);
  assert.equal(summary(room, 11).yanna.missed.includes(1), false);
  assert.deepEqual(summary(room, 11).yanna.missed.slice(-1), [10]);
});

test('money totals', () => {
  const s = summary({
    ticks: { '1-alex': 1, '2-yanna': 365 },
    money: {
      a: { kind: 'extra', who: 'alex', amount: 100.1 },
      b: { kind: 'transfer', who: 'yanna', amount: 365 },
      c: { kind: 'withdraw', who: 'alex', amount: 50 },
    },
  }, 4);
  assert.equal(s.total, 416.1);
  assert.equal(s.inBank, 315);
  assert.equal(s.alex.toMove, 101.1);
  assert.equal(s.yanna.toMove, 0);
  assert.deepEqual(s.yanna.missed, [3]);
  assert.equal(s.target, 66795);
});

test('investments use the online price only when there is one', () => {
  const room = { invest: { a: { amount: 660, code: 'GCASH', shares: 100 }, b: { amount: 500 }, c: { amount: 10, code: 'NOPE', shares: 1 } } };
  assert.deepEqual(investTotals(room, { GCASH: { price: 7.81 } }), { invested: 1170, value: 1291 });
});

test('applyOp sets and deletes without touching the original', () => {
  const a = {};
  const b = applyOp(a, ['ticks/1-alex', 1]);
  assert.deepEqual(a, {});
  assert.deepEqual(b, { ticks: { '1-alex': 1 } });
  assert.deepEqual(applyOp(b, ['ticks/1-alex', null]), { ticks: {} });
});
