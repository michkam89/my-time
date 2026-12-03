// Testy czystych funkcji kopii zapasowej z bloków categories-core + backup-core w app/index.html.
// Uruchamiać: TZ=Europe/Warsaw node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
const block = name => {
  const m = html.match(new RegExp(`// <${name}>([\\s\\S]*?)// </${name}>`));
  if (!m) throw new Error(`Brak bloku // <${name}> … // </${name}> w app/index.html`);
  return m[1];
};
const { loadCategories, parseBackup, isPristine, mergeBackup, importSummary } = new Function(
  block('categories-core') + block('backup-core') +
  '; return { loadCategories, parseBackup, isPristine, mergeBackup, importSummary };'
)();

const E = (id, cat = 'praca') => ({ id, category: cat, date: '2026-12-01', startTs: 1764590400000, durationSec: 3600, note: '' });
const C = (id, name = 'N', extra = {}) => ({ id, name, icon: '⭐', color: '#112233', ...extra });
const defs = () => loadCategories(null);
const local = (o = {}) => ({ entries: [], categories: defs(), activeSession: null, ...o });
const ids = l => l.map(c => c.id);

test('parseBackup: nie JSON / nie kopia', () => {
  assert.deepEqual(parseBackup('xx'), { error: 'To nie jest plik JSON.' });
  for (const t of ['{"a":1}', '5', 'null'])
    assert.deepEqual(parseBackup(t), { error: 'To nie jest kopia Mój Czas.' }, t);
});
test('parseBackup: tablica i obiekt', () => {
  assert.deepEqual(parseBackup(JSON.stringify([E('e-1')])), { entries: [E('e-1')], categories: null });
  assert.deepEqual(parseBackup(JSON.stringify({ entries: [E('e-1')], categories: [C('c-1')] })),
    { entries: [E('e-1')], categories: [C('c-1')] });
  const { note, ...noNote } = E('e-1');
  assert.equal(parseBackup(JSON.stringify([noNote])).entries[0].note, '');
});
test('parseBackup: błędy wpisów', () => {
  const list = Array.from({ length: 17 }, (_, i) => E('e-' + i));
  delete list[16].startTs;
  assert.deepEqual(parseBackup(JSON.stringify(list)), { error: 'Wpis nr 17: brak pola startTs' });
  const bad = (patch, field) => assert.deepEqual(parseBackup(JSON.stringify([{ ...E('e-1'), ...patch }])), { error: `Wpis nr 1: złe pole ${field}` });
  bad({ durationSec: 0 }, 'durationSec');
  bad({ id: "x');alert(1)//" }, 'id');
  bad({ category: 'a b' }, 'category');
  bad({ id: 5 }, 'id');
  bad({ category: 5 }, 'category');
  bad({ date: '2026-1-5' }, 'date');
  bad({ startTs: 'x' }, 'startTs');
  bad({ note: 5 }, 'note');
});
test('parseBackup: błędy kategorii', () => {
  const run = patch => parseBackup(JSON.stringify({ entries: [], categories: [{ ...C('c-1'), ...patch }] }));
  assert.deepEqual(run({ color: 'red" onclick="x' }), { error: 'Kategoria nr 1: złe pole color' });
  assert.deepEqual(run({ archived: 'yes' }), { error: 'Kategoria nr 1: złe pole archived' });
  assert.deepEqual(run({ name: '' }), { error: 'Kategoria nr 1: złe pole name' });
  assert.deepEqual(run({ id: 7 }), { error: 'Kategoria nr 1: złe pole id' });
  assert.deepEqual(run({ id: 'a"b' }), { error: 'Kategoria nr 1: złe pole id' });
});

test('isPristine', () => {
  assert.equal(isPristine([], loadCategories(null), null), true);
  assert.equal(isPristine([E('e-1')], loadCategories(null), null), false);
  const renamed = defs(); renamed[0].name = 'X';
  assert.equal(isPristine([], renamed, null), false);
  assert.equal(isPristine([], defs(), { category: 'praca' }), false);
});

test('merge: nietknięta + kategorie z pliku', () => {
  const fileCats = defs().map(c => c.id === 'praca' ? { ...c, name: 'Robota', archived: true } : c).concat(C('c-1'));
  const r = mergeBackup(local(), { entries: [], categories: fileCats });
  assert.deepEqual(r.categories, fileCats);
  assert.equal(r.categories.find(c => c.id === 'praca').name, 'Robota');
});
test('merge: nietknięta, categories null → lokalne', () => {
  assert.deepEqual(mergeBackup(local(), { entries: [E('e-1')], categories: null }).categories, defs());
});
test('merge: same zarchiwizowane → jest aktywna', () => {
  const r = mergeBackup(local(), { entries: [], categories: [C('c-1', 'A', { archived: true })] });
  assert.ok(r.categories.some(c => !c.archived));
});
test('merge: nietknięta, ale trwa sesja → scalanie', () => {
  const l = local({ activeSession: { category: 'praca' } });
  const r = mergeBackup(l, { entries: [], categories: [C('praca', 'Inna'), C('c-9')] });
  assert.equal(r.categories.find(c => c.id === 'praca').name, 'Praca');
  assert.deepEqual(ids(r.categories), [...ids(defs()), 'c-9']);
});
test('merge: powtórzone id kategorii w pliku → pierwsze', () => {
  const cats = [C('c-1', 'A'), C('c-1', 'B')];
  for (const l of [local(), local({ entries: [E('e-0')] })]) {
    const r = mergeBackup(l, { entries: [], categories: cats });
    const got = r.categories.filter(c => c.id === 'c-1');
    assert.equal(got.length, 1);
    assert.equal(got[0].name, 'A');
  }
});
test('merge: wpisy — lokalne wygrywają, duplikaty w pliku raz', () => {
  const r = mergeBackup(local({ entries: [{ ...E('e-1'), note: 'stara' }] }),
    { entries: [{ ...E('e-1'), note: 'nowa' }, E('e-2'), E('e-2')], categories: null });
  assert.equal(r.entries.length, 2);
  assert.equal(r.entries.find(e => e.id === 'e-1').note, 'stara');
  assert.equal(r.addedEntries, 1);
});
test('merge: powtórzone id wpisów w pliku także w trybie nietkniętym', () => {
  const r = mergeBackup(local(), { entries: [E('e-2'), E('e-2')], categories: null });
  assert.equal(r.entries.length, 1);
  assert.equal(r.addedEntries, 1);
});
test('merge: lokalna zmiana nazwy zostaje, nowa kategoria na końcu', () => {
  const cats = defs().map(c => c.id === 'praca' ? { ...c, name: 'Robota' } : c);
  const r = mergeBackup(local({ entries: [E('e-1')], categories: cats }),
    { entries: [], categories: [C('praca', 'Praca'), C('c-9')] });
  assert.equal(r.categories.find(c => c.id === 'praca').name, 'Robota');
  assert.equal(r.categories.at(-1).id, 'c-9');
  assert.equal(r.addedCategories, 1);
});
test('merge: brakująca domyślna kategoria wpisu → archived', () => {
  const cats = defs().filter(c => c.id !== 'praca');
  const r = mergeBackup(local({ entries: [E('e-0', 'inne')], categories: cats }),
    { entries: [E('e-5', 'praca'), E('e-6', 'zzz')], categories: null });
  const p = r.categories.find(c => c.id === 'praca');
  assert.equal(p.name, 'Praca');
  assert.equal(p.archived, true);
  assert.ok(!r.categories.some(c => c.id === 'zzz'));
});
test('merge: wejścia niezmienione', () => {
  const l = local({ entries: [E('e-1')], categories: defs().filter(c => c.id !== 'praca') });
  const b = { entries: [E('e-2', 'praca'), E('e-2', 'praca')], categories: [C('c-1'), C('c-1')] };
  const l0 = structuredClone(l), b0 = structuredClone(b);
  mergeBackup(l, b);
  mergeBackup(local(), b);
  assert.deepEqual(l, l0);
  assert.deepEqual(b, b0);
});

test('importSummary', () => {
  assert.equal(importSummary(120, 2), 'Dodać 120 wpisów i 2 kategorie?');
  assert.equal(importSummary(1, 0), 'Dodać 1 wpis?');
  assert.equal(importSummary(22, 1), 'Dodać 22 wpisy i 1 kategorię?');
  assert.equal(importSummary(12, 0), 'Dodać 12 wpisów?');
  assert.equal(importSummary(0, 5), 'Dodać 5 kategorii?');
  assert.equal(importSummary(0, 0), null);
});
