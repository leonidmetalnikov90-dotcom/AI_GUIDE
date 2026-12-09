import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NODES, MAPS } from '../public/content.js';

const PLAN_IDS = [
  'you', 'internet', 'datacenter', 'server', 'gpu', 'claude',
  'workspace', 'github', 'railway', 'laptop', 'digital-world',
];
const TEXT_FIELDS = ['title', 'subtitle', 'summary', 'analogy'];
const ONLY_BY_BUTTON = ['digital-world'];

// Конец предложения: . ! ? или … перед пробелом или концом строки.
// «вопрос?» внутри кавычек не считается — после ? идёт », а не пробел.
const sentenceCount = (s) => (s.match(/[.!?…]+(?=\s|$)/g) || []).length;
const wordCount = (s) => s.split(/\s+/).filter(Boolean).length;

// Та же логика, что в app.js: label заменяет заголовок, subtitle: false убирает подпись.
const boxTitle = (box) => box.label ?? NODES[box.node].title;
const boxSubtitle = (box) =>
  box.subtitle === false ? null : (box.subtitle ?? NODES[box.node].subtitle);

function parseViewBox(vb) {
  const [x, y, w, h] = vb.split(/\s+/).map(Number);
  return { x, y, w, h };
}

test('в учебнике есть все 11 узлов из плана (новые добавлять можно)', () => {
  for (const id of PLAN_IDS) assert.ok(NODES[id], `нет узла ${id}`);
});

for (const [id, node] of Object.entries(NODES)) {
  test(`узел ${id}: все поля заполнены, 2–4 абзаца, 1–3 связи`, () => {
    for (const field of TEXT_FIELDS) {
      assert.equal(typeof node[field], 'string', `${id}.${field} — строка`);
      assert.ok(node[field].trim().length > 0, `${id}.${field} не пустой`);
    }
    assert.ok(Array.isArray(node.body), `${id}.body — массив`);
    assert.ok(node.body.length >= 2 && node.body.length <= 4, `${id}: абзацев ${node.body.length}`);
    for (const p of node.body) assert.ok(typeof p === 'string' && p.trim(), `${id}: пустой абзац`);
    assert.ok(Array.isArray(node.related), `${id}.related — массив`);
    assert.ok(node.related.length >= 1 && node.related.length <= 3, `${id}: связей ${node.related.length}`);
  });

  test(`узел ${id}: тексты короткие`, () => {
    const words = wordCount(node.body.join(' '));
    assert.ok(words <= 160, `${id}: в body ${words} слов, нужно до ~150`);
    node.body.forEach((p, i) => {
      assert.ok(sentenceCount(p) <= 3, `${id}: в абзаце ${i + 1} больше трёх предложений`);
    });
    assert.equal(sentenceCount(node.summary), 1, `${id}: суть — одна фраза`);
    assert.equal(sentenceCount(node.analogy), 1, `${id}: аналогия — одна фраза`);
  });

  test(`узел ${id}: термины (если есть) — 2–4 штуки, определение одной фразой`, () => {
    if (node.terms === undefined) return;
    assert.ok(Array.isArray(node.terms), `${id}.terms — массив`);
    assert.ok(node.terms.length >= 2 && node.terms.length <= 4, `${id}: терминов ${node.terms.length}`);
    for (const t of node.terms) {
      assert.ok(typeof t.term === 'string' && t.term.trim(), `${id}: пустой термин`);
      assert.ok(typeof t.def === 'string' && t.def.trim(), `${id}: пустое определение «${t.term}»`);
      assert.equal(sentenceCount(t.def), 1, `${id}: «${t.term}» — определение одной фразой`);
      assert.ok(wordCount(t.def) <= 20, `${id}: «${t.term}» — определение до 20 слов`);
      assert.doesNotMatch(t.term + t.def, /[<>]/, `${id}: в термине есть < или >`);
    }
  });

  test(`узел ${id}: обычный текст без HTML`, () => {
    const all = [...TEXT_FIELDS.map((f) => node[f]), ...node.body];
    for (const s of all) assert.doesNotMatch(s, /[<>]/, `${id}: в тексте есть < или >`);
  });

  test(`узел ${id}: связанные узлы существуют`, () => {
    for (const rel of node.related) {
      assert.ok(NODES[rel], `${id}.related → ${rel} не существует`);
      assert.notEqual(rel, id, `${id} ссылается сам на себя`);
    }
    assert.equal(new Set(node.related).size, node.related.length, `${id}: связи повторяются`);
  });
}

test('у каждой схемы есть id, заголовок, блоки и стрелки', () => {
  assert.ok(MAPS.length >= 1);
  const ids = new Set();
  for (const map of MAPS) {
    assert.ok(map.id && !ids.has(map.id), `повтор или пустой id схемы: ${map.id}`);
    ids.add(map.id);
    assert.ok(map.title, `${map.id}: нет заголовка`);
    assert.ok(Array.isArray(map.boxes) && map.boxes.length > 0, `${map.id}: нет блоков`);
    assert.ok(Array.isArray(map.edges), `${map.id}: нет массива стрелок`);
  }
});

test('каждый блок и подпись стрелки ссылаются на существующий узел', () => {
  for (const map of MAPS) {
    for (const box of map.boxes) assert.ok(NODES[box.node], `${map.id}: блок → ${box.node}`);
    for (const edge of map.edges) {
      if (edge.labelNode) assert.ok(NODES[edge.labelNode], `${map.id}: стрелка → ${edge.labelNode}`);
    }
  }
});

test('каждый блок помещается в свой viewBox', () => {
  for (const map of MAPS) {
    const vb = parseViewBox(map.viewBox);
    for (const b of map.boxes) {
      const inside = b.x >= vb.x && b.y >= vb.y && b.x + b.w <= vb.x + vb.w && b.y + b.h <= vb.y + vb.h;
      assert.ok(inside, `${map.id}: блок ${b.node} (${b.x},${b.y},${b.w}×${b.h}) вылезает из ${map.viewBox}`);
    }
  }
});

test('концы стрелок и их подписи внутри viewBox', () => {
  for (const map of MAPS) {
    const vb = parseViewBox(map.viewBox);
    const ok = (x, y) => x >= vb.x && x <= vb.x + vb.w && y >= vb.y && y <= vb.y + vb.h;
    for (const e of map.edges) {
      assert.ok(ok(e.x1, e.y1) && ok(e.x2, e.y2), `${map.id}: стрелка вылезает из viewBox`);
      if (e.label) assert.ok(ok(e.labelX, e.labelY), `${map.id}: подпись «${e.label}» вне viewBox`);
    }
  }
});

test('каждый узел, кроме открываемых кнопкой, есть на схеме', () => {
  const onMaps = new Set();
  for (const map of MAPS) {
    for (const b of map.boxes) onMaps.add(b.node);
    for (const e of map.edges) if (e.labelNode) onMaps.add(e.labelNode);
  }
  for (const id of Object.keys(NODES)) {
    if (ONLY_BY_BUTTON.includes(id)) assert.ok(!onMaps.has(id), `${id} не должен быть на схеме`);
    else assert.ok(onMaps.has(id), `${id} нет ни на одной схеме`);
  }
});

test('надписи помещаются в блоки по ширине (грубая оценка)', () => {
  // Кириллица в system-ui: ~8px на символ при 14px, ~7px при 12px. С запасом 6px с каждой стороны.
  for (const map of MAPS) {
    for (const b of map.boxes) {
      const title = boxTitle(b);
      assert.ok(title.length * 8 <= b.w - 12, `${map.id}: «${title}» не влезает в ${b.w}px`);
      const sub = boxSubtitle(b);
      if (sub) assert.ok(sub.length * 7 <= b.w - 12, `${map.id}: «${sub}» не влезает в ${b.w}px`);
    }
  }
});
