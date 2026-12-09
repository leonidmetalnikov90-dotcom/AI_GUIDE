// Рисует схемы из content.js и открывает справку по клику.
// Верхняя часть — чистые функции (их проверяют тесты в Node),
// нижняя — работа со страницей, запускается только в браузере.
import { NODES, MAPS } from './content.js';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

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

function textEl(cls, x, y, content) {
  return `<text class="${cls}" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${escapeXml(content)}</text>`;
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

function renderEdge(edge, markerId) {
  const start = edge.both ? ` marker-start="url(#${markerId})"` : '';
  const line = `<line class="edge" x1="${edge.x1}" y1="${edge.y1}" x2="${edge.x2}" y2="${edge.y2}"${start} marker-end="url(#${markerId})"/>`;
  if (!edge.label) return line;

  const text = `<text class="edge-text" x="${edge.labelX}" y="${edge.labelY}" dominant-baseline="central">${escapeXml(edge.label)}</text>`;
  if (!edge.labelNode) return line + text;

  // Прозрачная подложка увеличивает область нажатия на телефоне.
  const hitW = edge.label.length * 8 + 12;
  return (
    line +
    `<g class="edge-label" data-node="${escapeXml(edge.labelNode)}" role="button" tabindex="0" aria-label="${escapeXml(edge.label)}">` +
    `<rect class="hit" x="${edge.labelX - 6}" y="${edge.labelY - 14}" width="${hitW}" height="28" rx="6"/>` +
    text +
    `</g>`
  );
}

export function renderMapSvg(map, nodes) {
  const markerId = `arrow-${map.id}`;
  const marker =
    `<defs><marker id="${markerId}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" ` +
    `markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M1 1L9 5L1 9" class="arrowhead"/></marker></defs>`;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="${map.viewBox}" role="group" aria-label="${escapeXml(map.title)}">` +
    marker +
    map.edges.map((e) => renderEdge(e, markerId)).join('') +
    map.boxes.map((b) => renderBox(b, nodes)).join('') +
    `</svg>`
  );
}

// ——— Страница ———

function init() {
  const mapsEl = document.getElementById('maps');
  const panel = document.getElementById('panel');
  const overlay = document.getElementById('overlay');
  const closeBtn = document.getElementById('panel-close');
  const el = (id) => document.getElementById(id);
  let returnFocus = null;

  for (const map of MAPS) {
    const section = document.createElement('section');
    section.className = 'map';
    const h2 = document.createElement('h2');
    h2.textContent = map.title;
    const hint = document.createElement('p');
    hint.className = 'scroll-hint';
    hint.textContent = 'Схему можно листать вбок →';
    const holder = document.createElement('div');
    holder.className = 'map-svg';
    holder.innerHTML = renderMapSvg(map, NODES); // весь текст внутри уже экранирован
    section.append(h2, hint, holder);
    mapsEl.append(section);
  }

  function open(id) {
    const node = NODES[id];
    if (!node) return;
    if (panel.hidden) returnFocus = document.activeElement;

    el('panel-sub').textContent = node.subtitle;
    el('panel-title').textContent = node.title;
    el('panel-summary').textContent = node.summary;
    el('panel-analogy').textContent = node.analogy;

    const body = el('panel-body');
    body.replaceChildren(
      ...node.body.map((text) => {
        const p = document.createElement('p');
        p.textContent = text;
        return p;
      }),
    );

    const terms = node.terms ?? [];
    el('panel-terms-wrap').hidden = terms.length === 0;
    el('panel-terms').replaceChildren(
      ...terms.flatMap(({ term, def }) => {
        const dt = document.createElement('dt');
        dt.textContent = term;
        const dd = document.createElement('dd');
        dd.textContent = def;
        return [dt, dd];
      }),
    );

    const related = el('panel-related');
    related.replaceChildren(
      ...node.related.map((rid) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip';
        b.dataset.node = rid;
        b.textContent = NODES[rid].title;
        return b;
      }),
    );

    panel.hidden = false;
    overlay.hidden = false;
    document.body.classList.add('panel-open');
    panel.scrollTop = 0;
    closeBtn.focus();
  }

  function close() {
    if (panel.hidden) return;
    panel.hidden = true;
    overlay.hidden = true;
    document.body.classList.remove('panel-open');
    if (returnFocus && document.contains(returnFocus)) returnFocus.focus();
    returnFocus = null;
  }

  document.addEventListener('click', (e) => {
    const target = e.target.closest('[data-node]');
    if (target) open(target.dataset.node);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') return close();

    const target = e.target.closest?.('g[data-node]');
    if (target && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      return open(target.dataset.node);
    }

    // Tab не уходит из открытой справки за затемнение.
    if (e.key === 'Tab' && !panel.hidden) {
      const items = [...panel.querySelectorAll('button')];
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

  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', close);
}

if (typeof document !== 'undefined') init();
