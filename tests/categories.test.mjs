// Testy czystych funkcji kategorii z bloku categories-core w app/index.html.
// Uruchamiać: TZ=Europe/Warsaw node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
const core = html.match(/\/\/ <categories-core>([\s\S]*?)\/\/ <\/categories-core>/);
if (!core) throw new Error('Brak bloku // <categories-core> … // </categories-core> w app/index.html');
const { DEFAULT_CATEGORIES, escapeHtml, loadCategories, activeCategories, catById, newCategoryId, canDelete, deleteCategory, statsCategories } = new Function(
  core[1] + `; return { DEFAULT_CATEGORIES, escapeHtml, loadCategories, activeCategories, catById, newCategoryId, canDelete, deleteCategory, statsCategories };`
)();

const DEF_IDS = ['dziecko', 'budowa', 'dom', 'praca', 'inne'];
const ids = list => list.map(c => c.id);
const defs = () => loadCategories(null);

test('loadCategories: brak, śmieci, pusta tablica, [null] → domyślne (kopie)', () => {
  for (const raw of [null, 'xx', '[]', '[null]', '{}']) {
    const cats = loadCategories(raw);
    assert.deepEqual(ids(cats), DEF_IDS, String(raw));
    assert.notEqual(cats, DEFAULT_CATEGORIES);
    assert.notEqual(cats[0], DEFAULT_CATEGORIES[0]);
  }
});
test('loadCategories: zapisana lista zostaje', () => {
  assert.equal(loadCategories(JSON.stringify([{ id: 'a', name: 'A', icon: 'x', color: '#000' }])).length, 1);
});
test('loadCategories: same zarchiwizowane → domyślne + zarchiwizowane', () => {
  const cats = loadCategories(JSON.stringify([{ id: 'x', name: 'X', icon: 'x', color: '#000', archived: true }]));
  assert.deepEqual(ids(cats), [...DEF_IDS, 'x']);
  assert.equal(cats[5].archived, true);
});
test('catById: aktywne, zarchiwizowane i nieznane', () => {
  const cats = deleteCategory(defs(), [{ category: 'praca' }], 'praca');
  assert.equal(catById(cats, 'inne').name, 'Inne');
  assert.equal(catById(cats, 'praca').name, 'Praca');
  const u = catById(cats, 'zzz');
  assert.equal(u.name, 'Nieznana'); assert.equal(u.icon, '❓'); assert.equal(u.id, 'zzz');
});
test('newCategoryId: unikalne', () => {
  assert.equal(newCategoryId([], 5), 'c-5');
  assert.equal(newCategoryId([{ id: 'c-' + (5).toString(36) }], 5), 'c-5-2');
  assert.equal(newCategoryId([{ id: 'c-5' }, { id: 'c-5-2', archived: true }], 5), 'c-5-3');
});
test('deleteCategory: z wpisami archiwizuje, bez wpisów usuwa, nie mutuje', () => {
  const cats = defs();
  const a = deleteCategory(cats, [{ category: 'praca' }], 'praca');
  assert.equal(a.length, 5); assert.equal(a.find(c => c.id === 'praca').archived, true);
  const b = deleteCategory(cats, [], 'praca');
  assert.deepEqual(ids(b), ['dziecko', 'budowa', 'dom', 'inne']);
  assert.deepEqual(ids(cats), DEF_IDS); assert.equal(cats[3].archived, undefined);
});
test('canDelete: aktywna sesja i ostatnia aktywna', () => {
  const cats = defs();
  assert.equal(canDelete(cats, 'praca', { category: 'praca' }), false);
  assert.equal(canDelete(cats, 'praca', null), true);
  const one = cats.map(c => c.id === 'inne' ? c : { ...c, archived: true });
  assert.equal(canDelete(one, 'inne', null), false);
  assert.deepEqual(ids(activeCategories(one)), ['inne']);
});
test('statsCategories: aktywne + zarchiwizowane/nieznane z czasem', () => {
  const cats = deleteCategory(defs(), [{ category: 'budowa' }], 'budowa');
  assert.deepEqual(ids(statsCategories(cats, ['budowa', 'zzz', 'praca'])), [...DEF_IDS, 'zzz']);
  assert.deepEqual(ids(statsCategories(cats, [])), ['dziecko', 'dom', 'praca', 'inne']);
});
test('escapeHtml', () => {
  assert.equal(escapeHtml('<b a="1">&\''), '&lt;b a=&quot;1&quot;&gt;&amp;&#39;');
});
