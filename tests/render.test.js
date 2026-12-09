import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escapeXml, boxLayout, renderMapSvg } from '../public/app.js';
import { NODES, MAPS } from '../public/content.js';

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
  assert.equal(l.cx, 340);
});

test('align: top — заголовок на y+25, подпись на y+45', () => {
  const box = { node: 'server', x: 70, y: 200, w: 380, h: 190, tone: 'teal', align: 'top' };
  const l = boxLayout(box, NODES);
  assert.equal(l.titleY, 225);
  assert.equal(l.subtitleY, 245);
});

test('subtitle-строка в блоке заменяет подпись узла', () => {
  const box = { node: 'claude', x: 60, y: 30, w: 160, h: 56, tone: 'purple', subtitle: 'пишет код' };
  const l = boxLayout(box, NODES);
  assert.equal(l.title, 'Claude');
  assert.equal(l.subtitle, 'пишет код');
});

test('каждый блок и подпись со ссылкой — кнопка с data-node, доступная с клавиатуры', () => {
  for (const map of MAPS) {
    const svg = renderMapSvg(map, NODES);
    const clickable = map.boxes.length + map.edges.filter((e) => e.labelNode).length;
    assert.equal(count(svg, 'data-node="'), clickable, `${map.id}: кликабельных элементов`);
    assert.equal(count(svg, 'role="button"'), clickable, `${map.id}: role=button`);
    assert.equal(count(svg, 'tabindex="0"'), clickable, `${map.id}: tabindex`);
  }
});

test('подпись «интернет» открывает узел internet', () => {
  const svg = renderMapSvg(MAPS.find((m) => m.id === 'where-claude-lives'), NODES);
  assert.match(svg, /data-node="internet"/);
  assert.match(svg, />интернет</);
});

test('SVG на всю ширину, со стрелкой-маркером на каждой линии', () => {
  for (const map of MAPS) {
    const svg = renderMapSvg(map, NODES);
    assert.match(svg, /^<svg [^>]*width="100%"/);
    assert.match(svg, new RegExp(`viewBox="${map.viewBox}"`));
    assert.match(svg, /<marker /);
    assert.equal(count(svg, `marker-end="url(#arrow-${map.id})"`), map.edges.length);
    assert.equal(count(svg, `marker-start="url(#arrow-${map.id})"`), map.edges.filter((e) => e.both).length);
  }
});

test('схема «Путь проекта» показывает бота, API и Telegram', () => {
  const svg = renderMapSvg(MAPS.find((m) => m.id === 'project-path'), NODES);
  for (const id of ['bot', 'api', 'telegram']) assert.match(svg, new RegExp(`data-node="${id}"`));
});

test('у контейнера скругление 20 и пунктир, у блоков скругление 8', () => {
  for (const map of MAPS) {
    const svg = renderMapSvg(map, NODES);
    const containers = map.boxes.filter((b) => b.kind === 'container').length;
    assert.equal(count(svg, 'rx="20"'), containers, `${map.id}: контейнеры`);
    assert.equal(count(svg, 'stroke-dasharray="6 4"'), containers, `${map.id}: пунктир`);
    assert.equal(count(svg, 'rx="8"'), map.boxes.length - containers, `${map.id}: блоки`);
  }
});

test('тон блока — только purple, teal или neutral', () => {
  for (const map of MAPS) {
    for (const b of map.boxes) assert.ok(['purple', 'teal', 'neutral'].includes(b.tone), `${map.id}: ${b.tone}`);
  }
});

test('весь текст в SVG экранируется', () => {
  const nodes = { x: { title: 'A<b>&', subtitle: '"q" <i>', summary: '', body: [], analogy: '', related: [] } };
  const map = {
    id: 'm', title: 't', viewBox: '0 0 200 100',
    boxes: [{ node: 'x', x: 0, y: 0, w: 200, h: 50, tone: 'neutral' }],
    edges: [{ x1: 0, y1: 60, x2: 100, y2: 60, label: '<script>', labelX: 10, labelY: 80, labelNode: 'x' }],
  };
  const svg = renderMapSvg(map, nodes);
  assert.match(svg, /A&lt;b&gt;&amp;/);
  assert.match(svg, /&quot;q&quot; &lt;i&gt;/);
  assert.match(svg, /&lt;script&gt;/);
  assert.doesNotMatch(svg, /<b>|<i>|<script>/);
});
