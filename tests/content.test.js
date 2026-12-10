import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NODES, MAPS, DIAGNOSTICS } from '../public/content/index.js';
import { normalize, mapNodeIds } from '../public/render.js';

// Узлы, которые обязаны быть (новые добавлять можно).
const REQUIRED_IDS = [
  'you', 'internet', 'datacenter', 'server', 'gpu', 'claude', 'workspace', 'github', 'railway', 'laptop',
  'digital-world', 'subscription', 'bot', 'api', 'telegram', 'channels', 'database', 'secrets', 'logs',
  'git-push', 'autodeploy', 'api-request', 'webhook', 'db-query', 'streaming',
];
const TEXT_FIELDS = ['title', 'subtitle', 'summary', 'analogy'];
const ONLY_BY_BUTTON = ['digital-world'];

// Конец предложения: . ! ? или … перед пробелом или концом строки.
// «вопрос?» внутри кавычек не считается — после ? идёт », а не пробел.
const sentenceCount = (s) => (s.match(/[.!?…]+(?=\s|$)/g) || []).length;
const wordCount = (s) => s.split(/\s+/).filter(Boolean).length;
const noHtml = (s, where) => assert.doesNotMatch(s, /[<>]/, `${where}: в тексте есть < или >`);
const nonEmpty = (s, where) => assert.ok(typeof s === 'string' && s.trim().length > 0, `${where}: пусто`);

// Та же логика, что в render.js: label заменяет заголовок, subtitle: false убирает подпись.
const boxTitle = (box) => box.label ?? NODES[box.node].title;
const boxSubtitle = (box) => (box.subtitle === false ? null : (box.subtitle ?? NODES[box.node].subtitle));

function parseViewBox(vb) {
  const [x, y, w, h] = vb.split(/\s+/).map(Number);
  return { x, y, w, h };
}

function checkParagraphs(list, where, maxWords) {
  assert.ok(Array.isArray(list), `${where} — массив`);
  assert.ok(list.length >= 2 && list.length <= 4, `${where}: абзацев ${list.length}, нужно 2–4`);
  list.forEach((p, i) => {
    nonEmpty(p, `${where}[${i}]`);
    noHtml(p, `${where}[${i}]`);
    assert.ok(sentenceCount(p) <= 3, `${where}: в абзаце ${i + 1} больше трёх предложений`);
  });
  const words = wordCount(list.join(' '));
  assert.ok(words <= maxWords, `${where}: ${words} слов, нужно до ${maxWords}`);
}

test('есть все обязательные карточки', () => {
  for (const id of REQUIRED_IDS) assert.ok(NODES[id], `нет карточки ${id}`);
});

for (const [id, node] of Object.entries(NODES)) {
  test(`${id}: шапка, «Просто», аналогия`, () => {
    assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/, `${id}: id латиницей через дефис`);
    for (const f of TEXT_FIELDS) {
      nonEmpty(node[f], `${id}.${f}`);
      noHtml(node[f], `${id}.${f}`);
    }
    assert.equal(sentenceCount(node.summary), 1, `${id}: тезис — одна фраза`);
    assert.equal(sentenceCount(node.analogy), 1, `${id}: аналогия — одна фраза`);
    checkParagraphs(node.body, `${id}.body`, 160);
  });

  if (node.essay) {
    if (node.deep) test(`${id}: «Под капотом»`, () => checkParagraphs(node.deep, `${id}.deep`, 170));
    continue;
  }

  test(`${id}: «Под капотом»`, () => {
    checkParagraphs(node.deep, `${id}.deep`, 170);
  });

  test(`${id}: «Где часто ломается» — 2–3 проблемы`, () => {
    assert.ok(Array.isArray(node.breaks) && node.breaks.length >= 2 && node.breaks.length <= 3, `${id}: проблем ${node.breaks?.length}`);
    for (const b of node.breaks) {
      nonEmpty(b.title, `${id}.breaks.title`);
      nonEmpty(b.text, `${id}.breaks.text`);
      noHtml(b.title + b.text, `${id}.breaks`);
      assert.ok(wordCount(b.title) <= 8, `${id}: заголовок проблемы «${b.title}» длиннее 8 слов`);
      assert.ok(sentenceCount(b.text) <= 2, `${id}: «${b.title}» — до двух предложений`);
    }
  });

  test(`${id}: «Деньги и лимиты»`, () => {
    for (const f of ['pay', 'leak']) {
      nonEmpty(node.money?.[f], `${id}.money.${f}`);
      noHtml(node.money[f], `${id}.money.${f}`);
      assert.ok(sentenceCount(node.money[f]) <= 2, `${id}.money.${f}: до двух предложений`);
    }
  });

  test(`${id}: «Пример вживую» — 3–6 строк`, () => {
    nonEmpty(node.example?.title, `${id}.example.title`);
    nonEmpty(node.example.code, `${id}.example.code`);
    const lines = node.example.code.split('\n').length;
    assert.ok(lines >= 3 && lines <= 6, `${id}: в примере ${lines} строк`);
  });

  test(`${id}: «Термины» — 2–4, определение одной фразой`, () => {
    assert.ok(Array.isArray(node.terms) && node.terms.length >= 2 && node.terms.length <= 4, `${id}: терминов ${node.terms?.length}`);
    for (const t of node.terms) {
      nonEmpty(t.term, `${id}: термин`);
      nonEmpty(t.def, `${id}: «${t.term}»`);
      noHtml(t.term + t.def, `${id}: «${t.term}»`);
      assert.equal(sentenceCount(t.def), 1, `${id}: «${t.term}» — определение одной фразой`);
      assert.ok(wordCount(t.def) <= 20, `${id}: «${t.term}» — определение до 20 слов`);
    }
  });
}

for (const [id, node] of Object.entries(NODES)) {
  test(`${id}: «Связано с» — 1–4 существующие карточки`, () => {
    assert.ok(Array.isArray(node.related) && node.related.length >= 1 && node.related.length <= 4, `${id}: связей ${node.related?.length}`);
    for (const rel of node.related) {
      assert.ok(NODES[rel], `${id}.related → ${rel} не существует`);
      assert.notEqual(rel, id, `${id} ссылается сам на себя`);
    }
    assert.equal(new Set(node.related).size, node.related.length, `${id}: связи повторяются`);
  });
}

test('каждый термин определён ровно в одной карточке', () => {
  const seen = new Map();
  for (const [id, node] of Object.entries(NODES)) {
    for (const t of node.terms ?? []) {
      const key = normalize(t.term);
      assert.ok(!seen.has(key), `термин «${t.term}» есть и в ${seen.get(key)}, и в ${id}`);
      seen.set(key, id);
    }
  }
});

// ——— Схемы ———

test('у каждой схемы есть id, заголовок, короткое имя, блоки и стрелки', () => {
  const ids = new Set();
  for (const map of MAPS) {
    assert.match(map.id, /^[a-z0-9-]+$/);
    assert.ok(!ids.has(map.id), `повтор id схемы: ${map.id}`);
    ids.add(map.id);
    nonEmpty(map.title, `${map.id}.title`);
    nonEmpty(map.short, `${map.id}.short`);
    assert.ok(map.boxes.length > 0, `${map.id}: нет блоков`);
    assert.ok(Array.isArray(map.edges), `${map.id}: нет стрелок`);
    assert.ok(!NODES[map.id], `${map.id}: id схемы совпадает с id карточки`);
  }
});

test('блоки и кликабельные стрелки ссылаются на существующие карточки', () => {
  for (const map of MAPS) {
    for (const box of map.boxes) {
      assert.ok(NODES[box.node], `${map.id}: блок → ${box.node}`);
      assert.ok(['purple', 'teal', 'neutral'].includes(box.tone), `${map.id}: цвет ${box.tone}`);
    }
    for (const e of map.edges) if (e.labelNode) assert.ok(NODES[e.labelNode], `${map.id}: стрелка → ${e.labelNode}`);
  }
});

test('у стрелок уникальные id внутри схемы', () => {
  for (const map of MAPS) {
    const ids = map.edges.map((e) => e.id);
    for (const id of ids) assert.ok(id, `${map.id}: стрелка без id`);
    assert.equal(new Set(ids).size, ids.length, `${map.id}: id стрелок повторяются`);
  }
});

test('шаги «Пройти путь» ссылаются на узлы и стрелки своей схемы', () => {
  for (const map of MAPS) {
    if (!map.steps) continue;
    assert.ok(map.steps.length >= 3, `${map.id}: меньше трёх шагов`);
    const onMap = new Set(mapNodeIds(map));
    const edges = new Set(map.edges.map((e) => e.id));
    for (const s of map.steps) {
      assert.ok(onMap.has(s.node), `${map.id}: шаг → ${s.node}, его нет на схеме`);
      if (s.edge) assert.ok(edges.has(s.edge), `${map.id}: шаг → стрелка ${s.edge}`);
      nonEmpty(s.text, `${map.id}: текст шага`);
      noHtml(s.text, `${map.id}: шаг`);
      assert.equal(sentenceCount(s.text), 1, `${map.id}: шаг «${s.text}» — одна строка`);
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

test('концы стрелок, подписи и надписи внутри viewBox', () => {
  for (const map of MAPS) {
    const vb = parseViewBox(map.viewBox);
    const ok = (x, y) => x >= vb.x && x <= vb.x + vb.w && y >= vb.y && y <= vb.y + vb.h;
    for (const e of map.edges) {
      assert.ok(ok(e.x1, e.y1) && ok(e.x2, e.y2), `${map.id}: стрелка ${e.id} вылезает из viewBox`);
      if (e.label) assert.ok(ok(e.labelX + e.label.length * 7, e.labelY), `${map.id}: подпись «${e.label}» вылезает`);
    }
    for (const t of map.texts ?? []) assert.ok(ok(t.x, t.y), `${map.id}: надпись «${t.text}» вне viewBox`);
  }
});

test('каждая карточка, кроме открываемых кнопкой, есть на схеме', () => {
  const onMaps = new Set(MAPS.flatMap(mapNodeIds));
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

test('блоки одной схемы не налезают друг на друга (кроме вложенных)', () => {
  const inside = (a, b) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
  const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (const map of MAPS) {
    map.boxes.forEach((a, i) => map.boxes.slice(i + 1).forEach((b) => {
      if (inside(a, b) || inside(b, a)) return;
      assert.ok(!overlap(a, b), `${map.id}: ${a.node} налезает на ${b.node}`);
    }));
  }
});

// ——— Простой язык ———
// Переписанные карточки и схемы. Список растёт по мере переписывания остальных.
const SIMPLE_CARDS = [
  'subscription', 'github', 'railway', 'bot', 'api', 'telegram', 'channels', 'you',
  'git-push', 'autodeploy', 'webhook', 'api-request',
  'datacenter', 'server', 'gpu', 'claude', 'workspace', 'laptop', 'internet',
  'context-build', 'system-prompt', 'history', 'rag', 'api-gateway', 'tokenization', 'kv-cache', 'weights', 'streaming',
  'database', 'browser', 'cloudflare', 'frontend', 'backend', 'cache-queue', 'external', 'https', 'rest-api', 'db-query',
  'local-dev', 'branch', 'pull-request', 'commit', 'merge', 'docker-build', 'release-check', 'ci', 'logs',
  'regular-bot', 'trigger', 'guardrails', 'agent-loop', 'agent-plan', 'tool-calling', 'agent-verify', 'agent-memory',
  'context-window', 'mcp',
  'paas', 'vps', 'gpu-server', 'serverless', 'ssh', 'nginx', 'docker-compose', 'local-llm', 'tunnel',
  'secrets', 'budget-guard', 'model-routing', 'token-economics', 'leaked-secret', 'rate-limits',
];
const SIMPLE_MAPS = [
  'project-path', 'where-claude-lives', 'request-anatomy', 'web-project', 'code-path', 'agent-vs-bot', 'where-to-run',
  'security-money',
];
const realWords = (s) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const sentences = (s) => s.split(/(?<=[.!?…])\s+/).filter(Boolean);

for (const id of SIMPLE_CARDS) {
  test(`${id}: простой язык — фразы до 12 слов, «Просто» до 70 слов`, () => {
    const node = NODES[id];
    for (const text of [node.summary, ...node.body]) {
      for (const sn of sentences(text)) assert.ok(realWords(sn) <= 12, `${id}: длинная фраза (${realWords(sn)} слов): «${sn}»`);
    }
    assert.ok(realWords(node.analogy) <= 16, `${id}: аналогия длиннее 16 слов`);
    const total = realWords(node.body.join(' '));
    assert.ok(total <= 70, `${id}: в «Просто» ${total} слов, нужно до 70`);
  });
}

test('простые схемы: до 7 блоков и до 7 шагов', () => {
  for (const id of SIMPLE_MAPS) {
    const map = MAPS.find((m) => m.id === id);
    const boxes = map.boxes.filter((b) => b.kind !== 'container').length;
    assert.ok(boxes <= 7, `${id}: блоков ${boxes}, нужно до 7`);
    assert.ok(map.steps.length <= 7, `${id}: шагов ${map.steps.length}, нужно до 7`);
  }
});

// ——— Разбор поломок ———

test('разборы поломок заполнены и ссылаются на существующие карточки', () => {
  const ids = new Set();
  for (const d of DIAGNOSTICS) {
    assert.match(d.id, /^[a-z0-9-]+$/);
    assert.ok(!ids.has(d.id), `повтор id поломки ${d.id}`);
    ids.add(d.id);
    for (const f of ['title', 'symptom', 'cause']) {
      nonEmpty(d[f], `${d.id}.${f}`);
      noHtml(d[f], `${d.id}.${f}`);
    }
    assert.ok(d.check.length >= 2 && d.check.length <= 4, `${d.id}: проверить 2–4 узла`);
    for (const c of d.check) assert.ok(NODES[c], `${d.id}: проверить → ${c} не существует`);
    assert.ok(d.fix.length >= 2 && d.fix.length <= 5, `${d.id}: шагов починки ${d.fix.length}`);
    for (const f of d.fix) { nonEmpty(f, `${d.id}.fix`); noHtml(f, `${d.id}.fix`); }
  }
});
