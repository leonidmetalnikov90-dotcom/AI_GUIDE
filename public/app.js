// Работа со страницей: схемы, шторка-справка, поиск, словарь, поломки, прогресс.
// Весь контент — в ./content/, чистые функции — в ./render.js.
import { NODES, MAPS, DIAGNOSTICS } from './content/index.js';
import {
  renderMapSvg, firstMapWithNode, mapProgress, buildGlossary,
  buildSearchIndex, search, parseHash, normalize, emptyState, sanitizeState,
} from './render.js';

const STORE_KEY = 'ai-guide';
const $ = (id) => document.getElementById(id);

function make(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function chip(nodeId) {
  const b = make('button', 'chip', NODES[nodeId].title);
  b.type = 'button';
  b.dataset.node = nodeId;
  return b;
}

// ——— Прогресс и заметки (localStorage) ———

let state = emptyState();
try {
  state = sanitizeState(JSON.parse(localStorage.getItem(STORE_KEY)), NODES);
} catch { /* приватный режим или битые данные — начинаем с чистого листа */ }

function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch { /* хранилище недоступно */ }
}

function refreshProgress() {
  for (const map of MAPS) {
    const out = document.querySelector(`#${map.id} .map-progress`);
    if (!out) continue;
    const { done, total } = mapProgress(map, state.studied);
    out.textContent = `Изучено ${done} из ${total}`;
  }
}

// ——— Схемы ———

function renderNav() {
  const links = [
    ...MAPS.map((m) => [m.id, m.short ?? m.title]),
    ...(DIAGNOSTICS.length ? [['diagnostics', 'Поломки']] : []),
    ['glossary', 'Словарь'],
  ];
  $('nav-links').replaceChildren(
    ...links.map(([id, text]) => {
      const a = make('a', 'nav-link', text);
      a.href = `#${id}`;
      return a;
    }),
  );
}

function renderMaps() {
  const root = $('maps');
  for (const map of MAPS) {
    const section = make('section', 'map');
    section.id = map.id;

    const head = make('div', 'map-head');
    head.append(make('h2', '', map.title), make('span', 'map-progress'));
    section.append(head);
    if (map.lead) section.append(make('p', 'map-lead', map.lead));

    const holder = make('div', 'map-svg');
    holder.innerHTML = renderMapSvg(map, NODES); // весь текст внутри уже экранирован

    const tools = make('div', 'map-tools');
    const hint = make('p', 'scroll-hint', 'Схему можно листать вбок →');
    const fit = make('button', 'text-btn', 'Вписать в экран');
    fit.type = 'button';
    fit.addEventListener('click', () => {
      const on = holder.classList.toggle('fit');
      fit.textContent = on ? 'Крупнее' : 'Вписать в экран';
      hint.style.visibility = on ? 'hidden' : '';
    });
    tools.append(hint, fit);

    section.append(tools, holder);
    if (map.steps?.length) section.append(renderStepper(map, holder));
    root.append(section);
  }
  refreshProgress();
}

// Пошаговый режим: подсвечивает узел и стрелку шага, остальное приглушает.
function renderStepper(map, holder) {
  const wrap = make('div', 'stepper');
  const start = make('button', 'text-btn', 'Пройти путь по шагам →');
  start.type = 'button';
  const ui = make('div', 'step-ui');
  ui.hidden = true;
  const prev = make('button', 'step-btn', '‹');
  const next = make('button', 'step-btn', '›');
  const stop = make('button', 'step-btn', '✕');
  const text = make('p', 'step-text');
  text.setAttribute('aria-live', 'polite');
  prev.setAttribute('aria-label', 'Шаг назад');
  next.setAttribute('aria-label', 'Шаг вперёд');
  stop.setAttribute('aria-label', 'Закончить');
  for (const b of [prev, next, stop]) b.type = 'button';
  ui.append(prev, text, next, stop);
  wrap.append(start, ui);

  const svg = holder.querySelector('svg');
  let i = 0;

  function show() {
    const step = map.steps[i];
    svg.classList.add('stepping');
    svg.querySelectorAll('.is-active').forEach((n) => n.classList.remove('is-active'));
    svg.querySelectorAll(`[data-node="${step.node}"]`).forEach((n) => {
      n.classList.add('is-active');
      n.closest('.edge-g')?.classList.add('is-active');
    });
    if (step.edge) svg.querySelector(`[data-edge="${step.edge}"]`)?.classList.add('is-active');
    text.textContent = `${i + 1}/${map.steps.length} · ${step.text}`;
    prev.disabled = i === 0;
    next.disabled = i === map.steps.length - 1;
  }

  start.addEventListener('click', () => {
    i = 0;
    start.hidden = true;
    ui.hidden = false;
    show();
    next.focus();
  });
  prev.addEventListener('click', () => { if (i > 0) { i -= 1; show(); } });
  next.addEventListener('click', () => { if (i < map.steps.length - 1) { i += 1; show(); } });
  stop.addEventListener('click', () => {
    svg.classList.remove('stepping');
    svg.querySelectorAll('.is-active').forEach((n) => n.classList.remove('is-active'));
    ui.hidden = true;
    start.hidden = false;
    start.focus();
  });
  return wrap;
}

// Прокрутить к узлу на схеме и мягко его подсветить.
function showOnMap(id) {
  const map = firstMapWithNode(MAPS, id);
  if (!map) return false;
  const target = document.querySelector(`#${map.id} svg [data-node="${id}"]`);
  if (!target) return false;
  closePanel();
  const holder = target.closest('.map-svg');
  holder.classList.add('fit'); // на телефоне блок может быть за краем
  target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
  target.classList.remove('flash');
  void target.getBBox();
  target.classList.add('flash');
  setTimeout(() => target.classList.remove('flash'), 2000);
  return true;
}

// ——— Поломки и словарь ———

function renderDiagnostics() {
  $('diagnostics').hidden = DIAGNOSTICS.length === 0;
  $('diag-list').replaceChildren(
    ...DIAGNOSTICS.map((d) => {
      const box = make('details', 'diag');
      box.id = `d-${d.id}`;
      box.append(make('summary', '', d.title));
      const body = make('div', 'diag-body');
      const fixList = make('ol', 'diag-fix');
      fixList.append(...d.fix.map((f) => make('li', '', f)));
      const checks = make('div', 'chips');
      checks.append(...d.check.map(chip));
      body.append(
        make('h3', '', 'Симптом'), make('p', '', d.symptom),
        make('h3', '', 'Что проверить первым'), checks,
        make('h3', '', 'Причина'), make('p', '', d.cause),
        make('h3', '', 'Как чинить'), fixList,
      );
      box.append(body);
      return box;
    }),
  );
}

function openDiag(id) {
  const box = $(`d-${id}`);
  if (!box) return;
  closePanel();
  box.open = true;
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const GLOSSARY = buildGlossary(NODES);

function renderGlossary() {
  const list = $('glossary-list');
  const items = GLOSSARY.map((g) => {
    const item = make('div', 'g-item');
    item.dataset.hay = normalize(`${g.term} ${g.def}`);
    const dt = make('dt');
    const open = make('button', 'term-link', g.term);
    open.type = 'button';
    open.dataset.node = g.nodeId;
    dt.append(open);
    const dd = make('dd', '', g.def + ' ');
    if (firstMapWithNode(MAPS, g.nodeId)) {
      const show = make('button', 'text-btn', 'Показать на схеме');
      show.type = 'button';
      show.dataset.show = g.nodeId;
      dd.append(show);
    }
    item.append(dt, dd);
    return item;
  });
  list.replaceChildren(...items);

  $('glossary-filter').addEventListener('input', (e) => {
    const words = normalize(e.target.value).split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const item of items) {
      const ok = words.every((w) => item.dataset.hay.includes(w));
      item.hidden = !ok;
      if (ok) shown += 1;
    }
    $('glossary-empty').hidden = shown > 0;
  });
}

// ——— Поиск ———

function setupSearch() {
  const index = buildSearchIndex(NODES, DIAGNOSTICS, GLOSSARY);
  const input = $('search');
  const list = $('search-results');
  let results = [];

  function hide() {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
  }

  function choose(r) {
    hide();
    input.value = '';
    input.blur();
    if (r.type === 'diag') openDiag(r.id);
    else openPanel(r.id);
  }

  input.addEventListener('input', () => {
    results = search(index, input.value);
    if (!input.value.trim()) return hide();
    list.replaceChildren(
      ...(results.length ? results : [null]).map((r, i) => {
        const li = make('li');
        if (!r) {
          li.append(make('p', 'search-empty', 'Ничего не нашлось'));
          return li;
        }
        const b = make('button', 'search-item');
        b.type = 'button';
        b.setAttribute('role', 'option');
        b.append(make('span', 'search-title', r.title), make('span', 'search-sub', r.sub));
        b.addEventListener('click', () => choose(results[i]));
        li.append(b);
        return li;
      }),
    );
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && results[0]) {
      e.preventDefault();
      choose(results[0]);
    } else if (e.key === 'ArrowDown' && !list.hidden) {
      e.preventDefault();
      list.querySelector('button')?.focus();
    } else if (e.key === 'Escape') {
      input.value = '';
      hide();
    }
  });

  list.addEventListener('keydown', (e) => {
    const items = [...list.querySelectorAll('button')];
    const at = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[Math.min(at + 1, items.length - 1)]?.focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); (at <= 0 ? input : items[at - 1]).focus(); }
    if (e.key === 'Escape') { hide(); input.focus(); }
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search')) hide();
  });
}

// ——— Шторка-справка ———

const panel = $('panel');
const overlay = $('overlay');
let current = null;
let backStack = [];
let returnFocus = null;
let lastAnchor = '';

function setHash(hash) {
  try { history.replaceState(null, '', hash || location.pathname + location.search); } catch { /* file:// */ }
}

function fillParagraphs(container, texts) {
  container.replaceChildren(...texts.map((t) => make('p', '', t)));
}

function fillDl(container, pairs) {
  container.replaceChildren(...pairs.flatMap(([dt, dd]) => [make('dt', '', dt), make('dd', '', dd)]));
}

function renderBody(node) {
  const deep = state.mode === 'deep' && node.deep;
  fillParagraphs($('panel-body'), deep ? node.deep : node.body);
  $('panel-analogy-wrap').hidden = Boolean(deep);
  for (const b of $('mode-switch').querySelectorAll('button')) {
    b.setAttribute('aria-pressed', String(b.dataset.mode === (deep ? 'deep' : 'simple')));
  }
}

function renderPanel(id) {
  const node = NODES[id];
  current = id;

  $('panel-back').hidden = backStack.length === 0;
  $('panel-sub').textContent = node.subtitle;
  $('panel-title').textContent = node.title;
  $('panel-summary').textContent = node.summary;
  $('panel-analogy').textContent = node.analogy;
  $('mode-switch').hidden = !node.deep;
  renderBody(node);

  $('panel-breaks-wrap').hidden = !node.breaks;
  $('panel-breaks').replaceChildren(
    ...(node.breaks ?? []).map((b) => {
      const li = make('li');
      li.append(make('span', 'b-title', b.title), make('span', 'b-text', b.text));
      return li;
    }),
  );

  $('panel-money-wrap').hidden = !node.money;
  if (node.money) fillDl($('panel-money'), [['Платите за', node.money.pay], ['Где утекают деньги', node.money.leak]]);

  const ex = $('panel-example-wrap');
  ex.hidden = !node.example;
  ex.open = false;
  if (node.example) {
    $('panel-example-title').textContent = `Пример вживую: ${node.example.title}`;
    $('panel-example').textContent = node.example.code;
  }

  $('panel-terms-wrap').hidden = !node.terms?.length;
  fillDl($('panel-terms'), (node.terms ?? []).map((t) => [t.term, t.def]));

  $('panel-related').replaceChildren(...node.related.map(chip));

  const studied = Boolean(state.studied[id]);
  const st = $('panel-studied');
  st.setAttribute('aria-pressed', String(studied));
  st.textContent = studied ? '✓ Изучено' : 'Отметить как изученное';
  $('panel-note').value = state.notes[id] ?? '';
  $('panel-note-wrap').open = Boolean(state.notes[id]);

  panel.scrollTop = 0;
  setHash(`#n=${id}`);
}

function openPanel(id, fromPanel = false) {
  if (!NODES[id]) return;
  if (fromPanel && current && current !== id) backStack.push(current);
  if (!fromPanel) backStack = [];
  if (panel.hidden) returnFocus = document.activeElement;

  renderPanel(id);
  panel.hidden = false;
  overlay.hidden = false;
  panel.style.transform = '';
  document.body.classList.add('panel-open');
  $('panel-close').focus();
}

function closePanel() {
  if (panel.hidden) return;
  panel.hidden = true;
  overlay.hidden = true;
  document.body.classList.remove('panel-open');
  current = null;
  backStack = [];
  setHash(lastAnchor ? `#${lastAnchor}` : '');
  if (returnFocus && document.contains(returnFocus)) returnFocus.focus({ preventScroll: true });
  returnFocus = null;
}

function setupPanel() {
  $('panel-close').addEventListener('click', closePanel);
  overlay.addEventListener('click', closePanel);
  $('panel-back').addEventListener('click', () => {
    const prev = backStack.pop();
    if (prev) renderPanel(prev);
    $('panel-close').focus();
  });

  $('mode-switch').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-mode]');
    if (!b || !current) return;
    state.mode = b.dataset.mode;
    save();
    renderBody(NODES[current]);
  });

  $('panel-studied').addEventListener('click', () => {
    if (!current) return;
    if (state.studied[current]) delete state.studied[current];
    else state.studied[current] = true;
    save();
    refreshProgress();
    const on = Boolean(state.studied[current]);
    $('panel-studied').setAttribute('aria-pressed', String(on));
    $('panel-studied').textContent = on ? '✓ Изучено' : 'Отметить как изученное';
  });

  $('panel-note').addEventListener('input', (e) => {
    if (!current) return;
    const v = e.target.value;
    if (v.trim()) state.notes[current] = v.slice(0, 5000);
    else delete state.notes[current];
    save();
  });

  // Закрытие свайпом вниз на телефоне: тянем за шапку шторки.
  let startY = null;
  let dy = 0;
  const head = panel.querySelector('.panel-head');
  head.addEventListener('touchstart', (e) => {
    if (!matchMedia('(max-width: 767.98px)').matches) return;
    startY = e.touches[0].clientY;
    dy = 0;
  }, { passive: true });
  head.addEventListener('touchmove', (e) => {
    if (startY === null) return;
    dy = Math.max(0, e.touches[0].clientY - startY);
    panel.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  head.addEventListener('touchend', () => {
    if (startY === null) return;
    startY = null;
    if (dy > 90) closePanel();
    else panel.style.transform = '';
  });
}

// ——— Экспорт и импорт ———

function setupStorage() {
  const status = $('store-status');
  $('export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = make('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ai-guide-progress.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('import').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      state = sanitizeState(JSON.parse(await file.text()), NODES);
      save();
      refreshProgress();
      status.textContent = ` Загружено: ${Object.keys(state.studied).length} отметок, ${Object.keys(state.notes).length} заметок.`;
    } catch {
      status.textContent = ' Не получилось прочитать файл: нужен JSON, скачанный отсюда.';
    }
  });
}

// ——— Ссылки и клавиатура ———

function handleHash() {
  const h = parseHash(location.hash);
  if (h.node && NODES[h.node]) return openPanel(h.node);
  if (h.diag) return openDiag(h.diag);
  if (h.anchor) {
    lastAnchor = h.anchor;
    closePanel();
    document.getElementById(h.anchor)?.scrollIntoView();
  }
}

function setupGlobal() {
  document.addEventListener('click', (e) => {
    const show = e.target.closest('[data-show]');
    if (show) return void showOnMap(show.dataset.show);
    const target = e.target.closest('[data-node]');
    if (target) openPanel(target.dataset.node, panel.contains(target));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) return closePanel();

    const target = e.target.closest?.('g[data-node]');
    if (target && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      return openPanel(target.dataset.node);
    }

    // Tab не уходит из открытой справки за затемнение.
    if (e.key === 'Tab' && !panel.hidden) {
      const items = [...panel.querySelectorAll('button, summary, textarea')]
        .filter((n) => n.getClientRects().length > 0);
      const first = items[0];
      const last = items[items.length - 1];
      if (!panel.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  window.addEventListener('hashchange', handleHash);
}

function init() {
  renderNav();
  renderMaps();
  renderDiagnostics();
  renderGlossary();
  setupSearch();
  setupPanel();
  setupStorage();
  setupGlobal();
  handleHash();
}

if (typeof document !== 'undefined') init();

