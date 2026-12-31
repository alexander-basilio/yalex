export const NAMES = { alex: 'Alex', yanna: 'Yanna' };
export const DAYS = 365;

const round = n => Math.round(n * 100) / 100;

// Day 1 is January 1, 2027, in the phone's own calendar.
export const dayOf = d =>
  Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2027, 0, 1)) / 864e5) + 1;
export const dateOf = day => new Date(2027, 0, day);

// Plan A pairs a small amount with a big one (₱366 a pair) and swaps who goes first each pair, so both pay the same.
export function due(plan, day) {
  if (plan === 'B') return { alex: day, yanna: 366 - day };
  const pair = Math.ceil(day / 2);
  const amount = day % 2 ? pair : 366 - pair;
  return day % 2 === pair % 2 ? { alex: amount } : { yanna: amount };
}

// room.plans = { d1: 'A', d60: 'B' }: each plan runs from its day until the next one, so switching never rewrites past days.
export function planFor(room, day) {
  let best = 0, plan = 'A';
  for (const [key, p] of Object.entries(room.plans || {})) {
    const from = +key.slice(1);
    if (from <= day && from > best) { best = from; plan = p; }
  }
  return plan;
}

export const dueOn = (room, day) => due(planFor(room, day), day);
export const paid = (room, day, who) => room.ticks?.[`${day}-${who}`];

export function switchDay(room, today) {
  const day = Math.max(1, today);
  return Object.keys(NAMES).some(w => paid(room, day, w) != null) ? day + 1 : day;
}

export function monthly(room) {
  const months = Array.from({ length: 12 }, () => ({ alex: 0, yanna: 0 }));
  for (let day = 1; day <= DAYS; day++)
    for (const [who, amount] of Object.entries(dueOn(room, day))) months[dateOf(day).getMonth()][who] += amount;
  return months;
}

export function summary(room, today) {
  const people = {};
  for (const who of Object.keys(NAMES)) people[who] = { saved: 0, moved: 0, missed: [] };
  let withdrawn = 0, target = 0;
  for (const [key, amount] of Object.entries(room.ticks || {})) people[key.split('-')[1]].saved += amount;
  for (const m of Object.values(room.money || {})) {
    if (m.kind === 'extra') people[m.who].saved += m.amount;
    if (m.kind === 'transfer') people[m.who].moved += m.amount;
    if (m.kind === 'withdraw') withdrawn += m.amount;
  }
  for (let day = 1; day <= DAYS; day++)
    for (const [who, amount] of Object.entries(dueOn(room, day))) {
      target += amount;
      if (day < today && paid(room, day, who) == null) people[who].missed.push(day);
    }
  for (const p of Object.values(people)) p.toMove = round(p.saved - p.moved);
  const { alex, yanna } = people;
  return {
    ...people, target,
    total: round(alex.saved + yanna.saved - withdrawn),
    inBank: round(alex.moved + yanna.moved - withdrawn),
  };
}

export function investTotals(room, prices) {
  let invested = 0, value = 0;
  for (const i of Object.values(room.invest || {})) {
    invested += i.amount;
    value += valueOf(i, prices) ?? i.amount;
  }
  return { invested: round(invested), value: round(value) };
}
export const valueOf = (i, prices) =>
  i.code && i.shares && prices[i.code] ? round(i.shares * prices[i.code].price) : null;

// Sets or (with null) deletes one value, the same way the online database does.
export function applyOp(room, [path, value]) {
  const next = structuredClone(room);
  const keys = path.split('/');
  const last = keys.pop();
  let at = next;
  for (const k of keys) at = at[k] ??= {};
  if (value === null) delete at[last]; else at[last] = value;
  return next;
}
