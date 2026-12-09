// Чистые функции: рисуют схемы, собирают словарь, поиск и прогресс.
// Работают и в браузере, и в Node — их проверяют тесты.

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

// ——— Схемы ———

// Где в блоке стоят заголовок и подпись.
export function boxLayout(box, nodes) {
  const node = nodes[box.node];
  const title = box.label ?? node.title;
  const subtitle = box.subtitle === false ? null : (box.subtitle ?? node.subtitle ?? null);
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;

  let titleY;
  let subtitleY = null;
  if (box.kind === 'container') {
    titleY = box.y + 28;
    if (subtitle) subtitleY = box.y + 48;
  } else if (box.align === 'top') {
    titleY = box.y + 25;
    if (subtitle) subtitleY = box.y + 45;
  } else if (subtitle) {
    titleY = cy - 10;
    subtitleY = cy + 10;
  } else {
    titleY = cy;
  }
  return { title, subtitle, cx, titleY, subtitleY };
}

function textEl(cls, x, y, content, anchor = 'middle') {
  return `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}" dominant-baseline="central">${escapeXml(content)}</text>`;
}

function renderBox(box, nodes) {
  const { title, subtitle, cx, titleY, subtitleY } = boxLayout(box, nodes);
  const isContainer = box.kind === 'container';
  const classes = ['box', `tone-${box.tone}`, isContainer ? 'container' : ''].filter(Boolean).join(' ');
  const shape = isContainer ? 'rx="20" stroke-dasharray="6 4"' : 'rx="8"';
  const ariaLabel = subtitle ? `${title}. ${subtitle}` : title;

  return (
    `<g class="${classes}" data-node="${escapeXml(box.node)}" role="button" tabindex="0" aria-label="${escapeXml(ariaLabel)}">` +
    `<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" ${shape}/>` +
    textEl('t', cx, titleY, title) +
    (subtitle ? textEl('s', cx, subtitleY, subtitle) : '') +
    `</g>`
  );
}

export const edgeId = (edge, index) => edge.id ?? `e${index}`;

function renderEdge(edge, index, markerId) {
  const coords = `x1="${edge.x1}" y1="${edge.y1}" x2="${edge.x2}" y2="${edge.y2}"`;
  const start = edge.both ? ` marker-start="url(#${markerId})"` : '';
  const line = `<line class="edge" ${coords}${start} marker-end="url(#${markerId})"/>`;
  const wrap = (inner) => `<g class="edge-g" data-edge="${escapeXml(edgeId(edge, index))}">${inner}</g>`;
  if (!edge.label) return wrap(line);

  const text = textEl('edge-text', edge.labelX, edge.labelY, edge.label, 'start');
  if (!edge.labelNode) return wrap(line + text);

  // Нажать можно и на подпись, и на саму линию: прозрачные подложки
  // увеличивают область нажатия на телефоне.
  const hitW = edge.label.length * 8 + 12;
  return wrap(
    `<g class="edge-label" data-node="${escapeXml(edge.labelNode)}" role="button" tabindex="0" aria-label="${escapeXml(edge.label)}">` +
    `<line class="hit-line" ${coords}/>` +
    `<rect class="hit" x="${edge.labelX - 6}" y="${edge.labelY - 14}" width="${hitW}" height="28" rx="6"/>` +
    line + text +
    `</g>`,
  );
}

export function renderMapSvg(map, nodes) {
  const markerId = `arrow-${map.id}`;
  const marker =
    `<defs><marker id="${markerId}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" ` +
    `markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M1 1L9 5L1 9" class="arrowhead"/></marker></defs>`;
  const notes = (map.texts ?? []).map((t) => textEl('edge-text', t.x, t.y, t.text));

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="${map.viewBox}" role="group" aria-label="${escapeXml(map.title)}">` +
    marker +
    // Рамки-контейнеры под стрелками, иначе их фон закроет стрелки внутри.
    map.boxes.filter((b) => b.kind === 'container').map((b) => renderBox(b, nodes)).join('') +
    map.edges.map((e, i) => renderEdge(e, i, markerId)).join('') +
    map.boxes.filter((b) => b.kind !== 'container').map((b) => renderBox(b, nodes)).join('') +
    notes.join('') +
    `</svg>`
  );
}

// Все узлы схемы (блоки и кликабельные стрелки) без повторов, в порядке появления.
export function mapNodeIds(map) {
  const ids = [...map.boxes.map((b) => b.node), ...map.edges.map((e) => e.labelNode).filter(Boolean)];
  return [...new Set(ids)];
}

export function firstMapWithNode(maps, id) {
  return maps.find((m) => mapNodeIds(m).includes(id)) ?? null;
}

export function mapProgress(map, studied) {
  const ids = mapNodeIds(map);
  return { done: ids.filter((id) => studied[id]).length, total: ids.length };
}

// ——— Словарь и поиск ———

export const normalize = (s) => String(s).toLowerCase().replace(/ё/g, 'е');

// Все термины из всех карточек, без повторов, по алфавиту.
export function buildGlossary(nodes) {
  const byTerm = new Map();
  for (const [nodeId, node] of Object.entries(nodes)) {
    for (const { term, def } of node.terms ?? []) {
      const key = normalize(term);
      if (!byTerm.has(key)) byTerm.set(key, { term, def, nodeId });
    }
  }
  return [...byTerm.values()].sort((a, b) => a.term.localeCompare(b.term, 'ru'));
}

export function buildSearchIndex(nodes, diagnostics, glossary) {
  const index = [];
  for (const [id, n] of Object.entries(nodes)) {
    const terms = (n.terms ?? []).map((t) => t.term).join(' ');
    index.push({ type: 'node', id, title: n.title, sub: n.subtitle, hay: normalize([n.title, n.subtitle, n.summary, terms].join(' ')) });
  }
  for (const d of diagnostics) {
    index.push({ type: 'diag', id: d.id, title: d.title, sub: 'Разбор поломки', hay: normalize([d.title, d.symptom, d.cause].join(' ')) });
  }
  for (const g of glossary) {
    index.push({ type: 'term', id: g.nodeId, title: g.term, sub: 'Термин', hay: normalize(`${g.term} ${g.def}`) });
  }
  return index;
}

export function search(index, query, limit = 8) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const rank = (e) => {
    const t = normalize(e.title);
    if (t.startsWith(words[0])) return 0;
    if (t.includes(words[0])) return 1;
    return 2;
  };
  return index
    .filter((e) => words.every((w) => e.hay.includes(w)))
    .map((e) => ({ e, r: rank(e) }))
    .sort((a, b) => a.r - b.r)
    .slice(0, limit)
    .map(({ e }) => e);
}

// ——— Ссылки ———

// #n=github — карточка, #d=bot-forgot — разбор поломки, #project-path — схема.
export function parseHash(hash) {
  const h = decodeURIComponent(String(hash).replace(/^#/, ''));
  if (h.startsWith('n=')) return { node: h.slice(2) };
  if (h.startsWith('d=')) return { diag: h.slice(2) };
  return h ? { anchor: h } : {};
}

// ——— Прогресс и заметки ———

export const STORE_VERSION = 1;

export function emptyState() {
  return { version: STORE_VERSION, studied: {}, notes: {}, mode: 'simple' };
}

// Принимает что угодно (localStorage, импортированный файл) и оставляет только понятное.
export function sanitizeState(raw, nodes) {
  const state = emptyState();
  if (!raw || typeof raw !== 'object') return state;
  for (const [id, v] of Object.entries(raw.studied ?? {})) {
    if (nodes[id] && v === true) state.studied[id] = true;
  }
  for (const [id, v] of Object.entries(raw.notes ?? {})) {
    if (nodes[id] && typeof v === 'string' && v.trim()) state.notes[id] = v.slice(0, 5000);
  }
  if (raw.mode === 'deep') state.mode = 'deep';
  return state;
}
