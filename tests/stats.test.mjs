// Testy czystych funkcji statystyk z bloku stats-core w app/index.html.
// Uruchamiać: TZ=Europe/Warsaw node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
const core = html.match(/\/\/ <stats-core>([\s\S]*?)\/\/ <\/stats-core>/);
if (!core) throw new Error('Brak bloku // <stats-core> … // </stats-core> w app/index.html');
const { addMonths, periodLabel, statsWindow, prevWindow, sumByCat, daysStarted, fmtDelta, fmtTotal, dayHeading, timeRange, manualDefaults, daySegments } = new Function(
  core[1] + `; return { addMonths, statsWindow, prevWindow, sumByCat, daysStarted, fmtDelta,
    periodLabel: typeof periodLabel !== 'undefined' ? periodLabel : undefined,
    fmtTotal: typeof fmtTotal !== 'undefined' ? fmtTotal : undefined,
    dayHeading: typeof dayHeading !== 'undefined' ? dayHeading : undefined,
    timeRange: typeof timeRange !== 'undefined' ? timeRange : undefined,
    manualDefaults: typeof manualDefaults !== 'undefined' ? manualDefaults : undefined,
    daySegments: typeof daySegments !== 'undefined' ? daySegments : undefined };`
)();

const d = s => new Date(s);
const p2 = n => String(n).padStart(2, '0');
const iso = x => `${x.getFullYear()}-${p2(x.getMonth() + 1)}-${p2(x.getDate())} ${p2(x.getHours())}:${p2(x.getMinutes())}`;

test('addMonths przycina koniec miesiąca', () => {
  assert.equal(iso(addMonths(d('2026-03-31T10:00'), -1)), '2026-02-28 10:00');
  assert.equal(iso(addMonths(d('2028-03-31T00:00'), -1)), '2028-02-29 00:00');
});
test('today calendar: 24 słupki godzinowe od północy', () => {
  const w = statsWindow('today', 'calendar', d('2026-12-03T14:20'));
  assert.equal(iso(w.start), '2026-12-03 00:00'); assert.equal(iso(w.end), '2026-12-04 00:00');
  assert.deepEqual(w.buckets.map(b => b.label), ['00', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23']);
});
test('today rolling: 24 h do następnej pełnej godziny', () => {
  const w = statsWindow('today', 'rolling', d('2026-12-03T14:20'));
  assert.equal(iso(w.start), '2026-12-02 15:00'); assert.equal(iso(w.end), '2026-12-03 15:00');
  assert.deepEqual(w.buckets.map(b => b.label), ['15', '16', '17', '18', '19', '20', '21', '22', '23', '00', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13', '14']);
  assert.equal(iso(statsWindow('today', 'rolling', d('2026-12-03T15:00')).end), '2026-12-03 16:00');
});
test('today rolling przez zmianę czasu: 23 ciągłe słupki (godzina 02 nie istnieje)', () => {
  const w = statsWindow('today', 'rolling', d('2026-03-29T12:10'));
  assert.equal(w.buckets.length, 23);
  assert.ok(!w.buckets.some(b => iso(b.start) === '2026-03-29 02:00'));
  w.buckets.forEach((b, i) => i && assert.equal(+b.start, +w.buckets[i - 1].end));
});
test('week calendar: Pn–Nd', () => {
  const w = statsWindow('week', 'calendar', d('2026-12-03T14:20')); // czwartek
  assert.equal(iso(w.start), '2026-11-30 00:00'); assert.equal(iso(w.end), '2026-12-07 00:00');
  assert.deepEqual(w.buckets.map(b => b.label), ['Pn 30', 'Wt 01', 'Śr 02', 'Cz 03', 'Pt 04', 'Sb 05', 'Nd 06']);
});
test('week calendar w niedzielę', () => {
  assert.equal(iso(statsWindow('week', 'calendar', d('2026-12-06T09:00')).start), '2026-11-30 00:00');
});
test('week rolling: 7 dni z dziś', () => {
  const w = statsWindow('week', 'rolling', d('2026-12-03T14:20'));
  assert.equal(iso(w.start), '2026-11-27 00:00'); assert.equal(iso(w.end), '2026-12-04 00:00');
  assert.equal(w.buckets.at(-1).label, 'Cz 03');
});
test('month calendar: tygodnie Pn–Nd przycięte', () => {
  const w = statsWindow('month', 'calendar', d('2026-12-03T14:20'));
  assert.equal(iso(w.start), '2026-12-01 00:00'); assert.equal(iso(w.end), '2027-01-01 00:00');
  assert.deepEqual(w.buckets.map(b => b.label), ['1–6', '7–13', '14–20', '21–27', '28–31']);
});
test('month calendar od niedzieli: jednodniowy słupek', () => {
  const w = statsWindow('month', 'calendar', d('2026-03-10T10:00')); // 1.03.2026 = niedziela
  assert.equal(w.buckets[0].label, '1'); assert.equal(w.buckets.length, 6);
});
test('month rolling: 30 dni, etykiety przez granicę miesiąca', () => {
  const w = statsWindow('month', 'rolling', d('2026-12-03T14:20'));
  assert.equal(iso(w.start), '2026-11-04 00:00'); assert.equal(iso(w.end), '2026-12-04 00:00');
  assert.deepEqual(w.buckets.map(b => b.label), ['4–8', '9–15', '16–22', '23–29', '30.11–3.12']);
});
test('year calendar i rolling', () => {
  const c = statsWindow('year', 'calendar', d('2026-12-03T14:20'));
  assert.equal(iso(c.start), '2026-01-01 00:00'); assert.equal(c.buckets.length, 12); assert.equal(c.buckets[0].label, 'Sty');
  const r = statsWindow('year', 'rolling', d('2026-12-03T14:20'));
  assert.equal(iso(r.start), '2026-01-01 00:00'); assert.equal(iso(r.end), '2027-01-01 00:00');
  const r2 = statsWindow('year', 'rolling', d('2026-04-15T10:00'));
  assert.equal(iso(r2.start), '2025-05-01 00:00');
  assert.deepEqual(r2.buckets.map(b => b.label).slice(0, 2), ['Maj', 'Cze']);
});
test('prevWindow calendar: ten sam fragment okresu wcześniej', () => {
  const now = d('2026-12-03T14:20');
  const p = prevWindow('week', 'calendar', now);
  assert.equal(iso(p.start), '2026-11-23 00:00'); assert.equal(iso(p.end), '2026-11-26 14:20');
  const t = prevWindow('today', 'calendar', now);
  assert.equal(iso(t.start), '2026-12-02 00:00'); assert.equal(iso(t.end), '2026-12-02 14:20');
  const m = prevWindow('month', 'calendar', d('2026-03-31T10:00'));
  assert.equal(iso(m.start), '2026-02-01 00:00'); assert.equal(iso(m.end), '2026-02-28 10:00');
  const y = prevWindow('year', 'calendar', now);
  assert.equal(iso(y.start), '2025-01-01 00:00'); assert.equal(iso(y.end), '2025-12-03 14:20');
});
test('prevWindow rolling: przesunięte o długość okna, koniec = przesunięte teraz', () => {
  const now = d('2026-12-03T14:20');
  const w = prevWindow('week', 'rolling', now);
  assert.equal(iso(w.start), '2026-11-20 00:00'); assert.equal(iso(w.end), '2026-11-26 14:20');
  const t = prevWindow('today', 'rolling', now);
  assert.equal(iso(t.start), '2026-12-01 15:00'); assert.equal(iso(t.end), '2026-12-02 14:20');
  const m = prevWindow('month', 'rolling', now);
  assert.equal(iso(m.start), '2026-10-05 00:00'); assert.equal(iso(m.end), '2026-11-03 14:20');
  const y = prevWindow('year', 'rolling', now);
  assert.equal(iso(y.start), '2025-01-01 00:00'); assert.equal(iso(y.end), '2025-12-03 14:20');
});

const E = (cat, ts, min) => ({ id: ts, category: cat, date: ts.slice(0, 10), startTs: +d(ts), durationSec: min * 60, note: '' });
test('sumByCat: część wpisu w [start, min(end, now)), przyszłość pominięta', () => {
  const es = [E('praca', '2026-12-03T09:00', 60), E('praca', '2026-12-03T18:00', 30), E('dom', '2026-12-02T23:59', 10), E('dom', '2026-12-03T00:00', 5)];
  const s = sumByCat(es, d('2026-12-03T00:00'), d('2026-12-04T00:00'), d('2026-12-03T14:20'));
  assert.deepEqual(s, { praca: 3600, dom: 840 }); // 23:59–00:09 → 9 min do 3 grudnia
});
test('sumByCat: wpis 10–13 dzieli się między przedziały 9–12 i 12–15', () => {
  const es = [E('praca', '2026-12-03T10:00', 180)];
  const now = d('2026-12-04T00:00');
  assert.deepEqual(sumByCat(es, d('2026-12-03T09:00'), d('2026-12-03T12:00'), now), { praca: 7200 });
  assert.deepEqual(sumByCat(es, d('2026-12-03T12:00'), d('2026-12-03T15:00'), now), { praca: 3600 });
  assert.deepEqual(sumByCat(es, d('2026-12-03T12:00'), d('2026-12-03T15:00'), d('2026-12-03T12:30')), { praca: 1800 });
});
test('daysStarted', () => {
  assert.equal(daysStarted(d('2026-11-30T00:00'), d('2026-12-03T14:20')), 4);
  assert.equal(daysStarted(d('2026-01-01T00:00'), d('2026-12-03T14:20')), 337);
  assert.equal(daysStarted(d('2026-03-29T00:00'), d('2026-03-30T08:00')), 2); // zmiana czasu
});
test('fmtDelta', () => {
  assert.equal(fmtDelta(7800 + 60000, 60000), '▲ +2h 10m (+13%)');
  assert.equal(fmtDelta(19800, 21600), '▼ −30m (−8%)');
  assert.equal(fmtDelta(3600, 0), '▲ +1h 0m');
  assert.equal(fmtDelta(600, 600), 'bez zmian');
});
test('fmtTotal: od 100 h same godziny', () => {
  assert.equal(fmtTotal(0), '0m');
  assert.equal(fmtTotal(99 * 3600 + 59 * 60), '99h 59m');
  assert.equal(fmtTotal(100 * 3600), '100 h');
  assert.equal(fmtTotal(2019 * 3600 + 51 * 60), '2020 h');
});
test('dayHeading', () => {
  const now = d('2026-12-03T00:30');
  assert.equal(dayHeading('2026-12-03', now), 'Dzisiaj');
  assert.equal(dayHeading('2026-12-02', now), 'Wczoraj');
  assert.equal(dayHeading('2026-12-01', now), 'wtorek, 1 grudnia');
  assert.equal(dayHeading('2025-12-02', now), 'wtorek, 2 grudnia 2025');
  assert.equal(dayHeading('2026-03-29', d('2026-03-30T08:00')), 'Wczoraj'); // zmiana czasu
});

test('timeRange: początek–koniec, także po północy', () => {
  assert.equal(timeRange(+d('2026-12-03T13:15'), 71 * 60), '13:15–14:26');
  assert.equal(timeRange(+d('2026-12-03T23:30'), 75 * 60), '23:30–00:45');
});
test('manualDefaults: godzinę temu, w dół do 5 min, data startu', () => {
  assert.deepEqual(manualDefaults(d('2026-12-03T14:03')), { date: '2026-12-03', time: '13:00' });
  assert.deepEqual(manualDefaults(d('2026-12-03T13:58')), { date: '2026-12-03', time: '12:55' });
  assert.deepEqual(manualDefaults(d('2026-12-04T00:30')), { date: '2026-12-03', time: '23:30' });
  assert.deepEqual(manualDefaults(d('2026-03-29T03:10')), { date: '2026-03-29', time: '01:10' });
});

test('statsWindow calendar z offsetem: poprzednie okresy', () => {
  const now = d('2026-12-03T14:20');
  const m = statsWindow('month', 'calendar', now, -1);
  assert.equal(iso(m.start), '2026-11-01 00:00');
  assert.equal(iso(m.end), '2026-12-01 00:00');
  assert.equal(iso(statsWindow('month', 'calendar', d('2026-03-31T10:00'), -1).start), '2026-02-01 00:00');
  const w = statsWindow('week', 'calendar', now, -1);
  assert.equal(iso(w.start), '2026-11-23 00:00');
  assert.equal(iso(w.end), '2026-11-30 00:00');
  const w2 = statsWindow('week', 'calendar', d('2026-03-31T12:00'), -1);
  assert.equal(iso(w2.start), '2026-03-23 00:00');
  assert.equal(iso(w2.end), '2026-03-30 00:00');
  assert.equal(w2.buckets.length, 7);
  const t = statsWindow('today', 'calendar', now, -2);
  assert.equal(iso(t.start), '2026-12-01 00:00');
  assert.equal(iso(t.end), '2026-12-02 00:00');
  assert.equal(t.buckets.length, 24);
  const y = statsWindow('year', 'calendar', now, -1);
  assert.equal(iso(y.start), '2025-01-01 00:00');
  assert.equal(iso(y.end), '2026-01-01 00:00');
});
test('statsWindow rolling ignoruje offset', () => {
  const now = d('2026-12-03T14:20');
  assert.equal(iso(statsWindow('week', 'rolling', now, -3).start), iso(statsWindow('week', 'rolling', now).start));
});
test('prevWindow z offsetem: cały poprzedni okres', () => {
  const p = prevWindow('month', 'calendar', d('2026-12-03T14:20'), -1);
  assert.equal(iso(p.start), '2026-10-01 00:00');
  assert.equal(iso(p.end), '2026-11-01 00:00');
});
test('periodLabel', () => {
  const now = d('2026-12-03T14:20');
  assert.equal(periodLabel('today', d('2026-12-03T00:00'), now), 'Dzisiaj');
  assert.equal(periodLabel('today', d('2026-12-02T00:00'), now), 'Wczoraj');
  assert.equal(periodLabel('today', d('2026-12-01T00:00'), now), 'wtorek, 1 grudnia');
  assert.equal(periodLabel('week', d('2026-11-23T00:00'), now), '23–29 listopada');
  assert.equal(periodLabel('week', d('2025-12-29T00:00'), now), '29 gru – 4 sty');
  assert.equal(periodLabel('week', d('2025-11-24T00:00'), now), '24–30 listopada 2025');
  assert.equal(periodLabel('month', d('2026-11-01T00:00'), now), 'listopad 2026');
  assert.equal(periodLabel('year', d('2025-01-01T00:00'), now), '2025');
});
test('daysStarted dla pełnego miesiąca', () => {
  assert.equal(daysStarted(d('2026-11-01T00:00'), new Date(+d('2026-12-01T00:00') - 1)), 30);
});

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);
const en = (category, start, durationSec) => ({ category, startTs: +d(start), durationSec });

test('daySegments: ułamki doby, przycięcie do północy i do teraz, kolejność po startTs', () => {
  const segs = daySegments([
    en('praca', '2026-12-16T14:00', 3600),   // trwa: przycięty do 14:32
    en('dom', '2026-12-15T10:00', 3600),     // cały wczoraj: pominięty
    en('dziecko', '2026-12-16T06:00', 3600),
    en('praca', '2026-12-15T23:30', 4200),   // wczoraj 23:30 – dziś 0:40
  ], d('2026-12-16T14:32'));
  assert.deepEqual(segs.map(s => s.category), ['praca', 'dziecko', 'praca']);
  near(segs[0].from, 0); near(segs[0].to, 40 / 1440);
  near(segs[1].from, 6 / 24); near(segs[1].to, 7 / 24);
  near(segs[2].from, 14 / 24); near(segs[2].to, 872 / 1440);
});
test('daySegments: przycięcie do teraz na granicach doby', () => {
  const [s] = daySegments([en('praca', '2026-12-16T23:00', 7200)], d('2026-12-17T00:00'));
  assert.equal(s, undefined); // 17.12 o 0:00: z nowej doby jeszcze nic nie minęło
  const [t] = daySegments([en('praca', '2026-12-16T23:00', 7200)], d('2026-12-16T23:59:59'));
  near(t.from, 23 / 24); assert.ok(t.to < 1);
});
test('daySegments: doba 25 h przy zmianie czasu', () => {
  const [s] = daySegments([en('praca', '2026-10-25T12:00', 3600)], d('2026-10-25T23:00'));
  near(s.from, 13 / 25); near(s.to, 14 / 25);
});
