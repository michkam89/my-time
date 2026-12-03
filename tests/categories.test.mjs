// Testy czystych funkcji kategorii z bloku categories-core w app/index.html.
// Uruchamiać: TZ=Europe/Warsaw node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
const core = html.match(/\/\/ <categories-core>([\s\S]*?)\/\/ <\/categories-core>/);
if (!core) throw new Error('Brak bloku // <categories-core> … // </categories-core> w app/index.html');
const { CATEGORY_COLORS, DEFAULT_CATEGORIES, escapeHtml, loadCategories, activeCategories, catById, newCategoryId, canDelete, deleteCategory, statsCategories, addCategory, freeColors } = new Function(
  core[1] + `; return { CATEGORY_COLORS, DEFAULT_CATEGORIES, escapeHtml, loadCategories, activeCategories, catById, newCategoryId, canDelete, deleteCategory, statsCategories,
    addCategory: typeof addCategory !== 'undefined' ? addCategory : undefined,
    freeColors: typeof freeColors !== 'undefined' ? freeColors : undefined };`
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
test('addCategory: nowa na końcu z nowym id', () => {
  const cats = defs();
  const next = addCategory(cats, 'Sport', '🏃', '#EF4444', 5);
  assert.equal(next.length, 6);
  assert.deepEqual(next[5], { id: 'c-5', name: 'Sport', icon: '🏃', color: '#EF4444' });
  assert.equal(cats.length, 5);
});
test('addCategory: nazwa aktywnej (bez względu na wielkość liter i spacje) → null', () => {
  assert.equal(addCategory(defs(), '  praca ', '💼', '#000', 5), null);
});
test('addCategory: nazwa zarchiwizowanej → przywraca ją (to samo id, ikona, kolor)', () => {
  const cats = deleteCategory(defs(), [{ category: 'praca' }], 'praca');
  const next = addCategory(cats, 'Praca', '💼', '#000', 5);
  assert.equal(next.length, 5);
  assert.deepEqual(next.find(c => c.id === 'praca'), { id: 'praca', name: 'Praca', icon: '💻', color: '#4F46E5' });
  assert.equal(cats.find(c => c.id === 'praca').archived, true);
});

test('freeColors: bez kolorów zajętych przez kategorie (też zarchiwizowane)', () => {
  const cats = defs().concat({ id: 'x', name: 'X', icon: 'x', color: '#EF4444', archived: true });
  assert.deepEqual(freeColors(cats), ['#06B6D4', '#84CC16', '#F97316', '#64748B']);
});
test('freeColors: wszystkie zajęte → cała paleta', () => {
  const cats = CATEGORY_COLORS.map((color, i) => ({ id: 'c' + i, name: 'C' + i, icon: 'x', color }));
  assert.deepEqual(freeColors(cats), CATEGORY_COLORS);
});
