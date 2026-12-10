import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeXml, boxLayout, renderMapSvg, mapNodeIds, mapProgress, firstMapWithNode,
  buildGlossary, buildSearchIndex, search, parseHash, sanitizeState,
} from '../public/render.js';
import { NODES, MAPS, DIAGNOSTICS } from '../public/content/index.js';

const count = (s, needle) => s.split(needle).length - 1;

test('escapeXml экранирует & < > и кавычки', () => {
  assert.equal(escapeXml(`a & b <c> "d" 'e'`), 'a &amp; b &lt;c&gt; &quot;d&quot; &#39;e&#39;');
});

test('блок с подписью: заголовок на центр −10, подпись на центр +10', () => {
  const box = { node: 'you', x: 210, y: 30, w: 260, h: 56, tone: 'neutral' };
  assert.deepEqual(boxLayout(box, NODES), {
    title: 'Вы', subtitle: 'телефон, приложение Claude', cx: 340, titleY: 48, subtitleY: 68,
  });
});

test('блок без подписи: заголовок ровно по центру, label заменяет заголовок', () => {
  const box = { node: 'gpu', x: 90, y: 262, w: 70, h: 44, tone: 'purple', label: 'GPU', subtitle: false };
  assert.deepEqual(boxLayout(box, NODES), { title: 'GPU', subtitle: null, cx: 125, titleY: 284, subtitleY: null });
});

test('контейнер: заголовок на y+28, подпись на y+48', () => {
  const box = { node: 'datacenter', x: 40, y: 130, w: 600, h: 290, tone: 'neutral', kind: 'container' };
  const l = boxLayout(box, NODES);
  assert.equal(l.titleY, 158);
  assert.equal(l.subtitleY, 178);
});

test('каждый блок и кликабельная стрелка — кнопка с data-node, доступная с клавиатуры', () => {
  for (const map of MAPS) {
    const svg = renderMapSvg(map, NODES);
    const clickable = map.boxes.length + map.edges.filter((e) => e.labelNode).length;
    assert.equal(count(svg, 'data-node="'), clickable, `${map.id}: кликабельных элементов`);
    assert.equal(count(svg, 'role="button"'), clickable, `${map.id}: role=button`);
    assert.equal(count(svg, 'tabindex="0"'), clickable, `${map.id}: tabindex`);
  }
});

test('каждая стрелка обёрнута в группу с data-edge для пошагового режима', () => {
  for (const map of MAPS) {
    const svg = renderMapSvg(map, NODES);
    for (const e of map.edges) assert.match(svg, new RegExp(`data-edge="${e.id}"`));
  }
});

test('стрелки с маркерами: на конце у всех, в начале — у двусторонних', () => {
  for (const map of MAPS) {
    const svg = renderMapSvg(map, NODES);
    assert.match(svg, /^<svg [^>]*width="100%"/);
    // У кликабельной стрелки видимая линия одна, прозрачная hit-line без маркера.
    assert.equal(count(svg, `marker-end="url(#arrow-${map.id})"`), map.edges.length);
    assert.equal(count(svg, `marker-start="url(#arrow-${map.id})"`), map.edges.filter((e) => e.both).length);
  }
});

test('«Путь проекта»: новые узлы и все ключевые стрелки кликабельны', () => {
  const map = MAPS.find((m) => m.id === 'project-path');
  const svg = renderMapSvg(map, NODES);
  for (const id of ['database', 'secrets', 'logs', 'channels', 'subscription', 'api']) {
    assert.match(svg, new RegExp(`data-node="${id}"`), `нет блока ${id}`);
  }
  for (const id of ['git-push', 'autodeploy', 'api-request', 'webhook', 'db-query', 'streaming']) {
    assert.match(svg, new RegExp(`class="edge-label" data-node="${id}"`), `стрелка ${id} не кликабельна`);
  }
});

test('mapNodeIds и прогресс по схеме', () => {
  const map = MAPS.find((m) => m.id === 'where-claude-lives');
  const ids = mapNodeIds(map);
  assert.equal(ids.filter((id) => id === 'gpu').length, 1, 'повторы убраны');
  assert.ok(ids.includes('internet'), 'кликабельная стрелка входит в схему');
  assert.deepEqual(mapProgress(map, { gpu: true, internet: true, telegram: true }), { done: 2, total: ids.length });
  assert.equal(firstMapWithNode(MAPS, 'internet').id, 'where-claude-lives');
  assert.equal(firstMapWithNode(MAPS, 'digital-world'), null);
});

test('словарь собирается из всех карточек, по алфавиту, со ссылкой на карточку', () => {
  const g = buildGlossary(NODES);
  const total = Object.values(NODES).reduce((n, node) => n + (node.terms?.length ?? 0), 0);
  assert.equal(g.length, total);
  for (let i = 1; i < g.length; i++) assert.ok(g[i - 1].term.localeCompare(g[i].term, 'ru') <= 0);
  for (const e of g) assert.ok(NODES[e.nodeId]);
});

test('поиск находит карточки по названию и термины, без учёта регистра и ё', () => {
  const index = buildSearchIndex(NODES, DIAGNOSTICS, buildGlossary(NODES));
  assert.equal(search(index, 'railway')[0].id, 'railway');
  assert.ok(search(index, 'ВЕБХУК').length > 0 || search(index, 'webhook').length > 0);
  assert.ok(search(index, 'полёт').every((r) => r.type));
  assert.ok(search(index, 'перезапуск').length > 0);
  assert.deepEqual(search(index, '   '), []);
  assert.ok(search(index, 'а', 5).length <= 5);
});

test('parseHash: карточка, поломка, якорь схемы', () => {
  assert.deepEqual(parseHash('#n=github'), { node: 'github' });
  assert.deepEqual(parseHash('#d=bot-forgot'), { diag: 'bot-forgot' });
  assert.deepEqual(parseHash('#project-path'), { anchor: 'project-path' });
  assert.deepEqual(parseHash(''), {});
});

test('sanitizeState оставляет только известные карточки и строки', () => {
  const s = sanitizeState({
    studied: { github: true, nope: true, gpu: 'yes' },
    notes: { github: 'проверить ветку', ghost: 'x', gpu: 42, api: '   ' },
    mode: 'deep',
  }, NODES);
  assert.deepEqual(s.studied, { github: true });
  assert.deepEqual(s.notes, { github: 'проверить ветку' });
  assert.equal(s.mode, 'deep');
  assert.deepEqual(sanitizeState('мусор', NODES).studied, {});
  assert.equal(sanitizeState({ mode: 'hack' }, NODES).mode, 'simple');
});

test('рамки-контейнеры рисуются раньше стрелок, чтобы не закрывать их', () => {
  for (const map of MAPS) {
    const svg = renderMapSvg(map, NODES);
    const firstEdge = svg.indexOf('class="edge-g"');
    for (const b of map.boxes.filter((x) => x.kind === 'container')) {
      const at = svg.indexOf(`data-node="${b.node}"`);
      assert.ok(firstEdge === -1 || at < firstEdge, `${map.id}: контейнер ${b.node} поверх стрелок`);
    }
  }
});
