// ВСЯ модель данных учебника. Вёрстку для новой темы править не нужно.
//
// Как добавить тему:
//   1. Создайте файл в nodes/ с карточками (формат ниже) и подключите его в merge().
//   2. Добавьте схему в maps.js: блоки, стрелки, шаги.
//   3. При желании — разбор поломки в diagnostics.js.
//   4. `npm test` проверит формат, длину текстов и все перекрёстные ссылки.
//
// Карточка (узел) — ключ = id, латиницей через дефис:
//   title, subtitle, summary   — заголовок, подпись, жирный тезис (одна фраза)
//   body: [абзацы]             — «Просто»: 2–4 абзаца, фразы до 12 слов, всего до 70 слов
//   deep: [абзацы]             — «Под капотом»: 2–4 абзаца инженерной конкретики
//   analogy                    — одна фраза
//   breaks: [{ title, text }]  — «Где часто ломается»: 2–3 проблемы и как их распознать
//   money: { pay, leak }       — «Деньги и лимиты»: за что платят и где утекают деньги
//   example: { title, code }   — «Пример вживую»: 3–6 строк реального артефакта
//   terms: [{ term, def }]     — «Термины»: 2–4 понятия, они же попадают в общий словарь
//   related: [id]              — «Связано с»: 1–4 карточки, в том числе стрелки-механизмы
//   essay: true                — карточка-размышление: блоки deep…example не нужны
//   Только обычный текст, без HTML (кроме code — он выводится как есть).

import basics from './nodes/basics.js';
import power from './nodes/power.js';
import core from './nodes/core.js';
import project from './nodes/project.js';
import request from './nodes/request.js';
import web from './nodes/web.js';
import cicd from './nodes/cicd.js';
import agent from './nodes/agent.js';
import hosting from './nodes/hosting.js';
import security from './nodes/security.js';
import { MAPS } from './maps.js';
import { DIAGNOSTICS } from './diagnostics.js';

function merge(...parts) {
  const out = {};
  for (const part of parts) {
    for (const [id, node] of Object.entries(part)) {
      if (out[id]) throw new Error(`Карточка ${id} описана дважды`);
      out[id] = node;
    }
  }
  return out;
}

export const NODES = merge(basics, power, core, project, request, web, cicd, agent, hosting, security);
export { MAPS, DIAGNOSTICS };
