// Схемы. Каждая рисуется из своих блоков и стрелок, координаты — в единицах viewBox.
//
// map:  { id, title, short, lead?, viewBox, boxes, edges, texts?, steps? }
//       short — надпись в верхней навигации, lead — одна строка под заголовком.
// box:  { node, x, y, w, h, tone: 'purple' | 'teal' | 'neutral',
//         kind?: 'container', align?: 'top', label?, subtitle?: string | false }
//       purple — ИИ и вычисления, teal — инфраструктура и код, neutral — люди и внешние сервисы.
//       label заменяет заголовок, subtitle: false убирает подпись.
//       Порядок в массиве — порядок отрисовки (сначала то, что под низом).
// edge: { id, x1, y1, x2, y2, both?, label?, labelX?, labelY?, labelNode? }
//       labelNode делает стрелку кликабельной: она открывает карточку механизма.
// text: { x, y, text } — поясняющая надпись без рамки.
// step: { node, edge?, text } — шаг режима «Пройти путь»: подсвечивает узел и стрелку.

export const MAPS = [
  {
    id: 'where-claude-lives',
    title: 'Где живёт Claude',
    short: 'Где живёт Claude',
    lead: 'Что физически происходит, когда вы пишете Claude в приложении.',
    viewBox: '0 0 680 560',
    boxes: [
      { node: 'you',        x: 210, y: 30,  w: 260, h: 56,  tone: 'neutral', subtitle: 'приложение по подписке' },
      { node: 'datacenter', x: 40,  y: 130, w: 600, h: 290, tone: 'neutral', kind: 'container' },
      { node: 'server',     x: 70,  y: 200, w: 380, h: 190, tone: 'teal', align: 'top' },
      { node: 'gpu', x: 90,  y: 262, w: 70, h: 44, tone: 'purple', label: 'GPU', subtitle: false },
      { node: 'gpu', x: 180, y: 262, w: 70, h: 44, tone: 'purple', label: 'GPU', subtitle: false },
      { node: 'gpu', x: 270, y: 262, w: 70, h: 44, tone: 'purple', label: 'GPU', subtitle: false },
      { node: 'gpu', x: 360, y: 262, w: 70, h: 44, tone: 'purple', label: 'GPU', subtitle: false },
      { node: 'claude',     x: 150, y: 324, w: 220, h: 44,  tone: 'purple', label: 'Claude (модель)', subtitle: false },
      { node: 'workspace',  x: 470, y: 200, w: 150, h: 190, tone: 'teal' },
      { node: 'github',     x: 60,  y: 470, w: 170, h: 56,  tone: 'neutral' },
      { node: 'railway',    x: 255, y: 470, w: 170, h: 56,  tone: 'neutral' },
      { node: 'laptop',     x: 450, y: 470, w: 170, h: 56,  tone: 'neutral' },
    ],
    edges: [
      { id: 'net', x1: 340, y1: 86, x2: 340, y2: 126, label: 'интернет', labelX: 352, labelY: 106, labelNode: 'internet' },
      { id: 'to-github',  x1: 145, y1: 420, x2: 145, y2: 466 },
      { id: 'to-railway', x1: 340, y1: 420, x2: 340, y2: 466 },
      { id: 'to-laptop',  x1: 535, y1: 420, x2: 535, y2: 466 },
    ],
    steps: [
      { node: 'you', text: 'Вы пишете сообщение в приложении Claude по подписке.' },
      { node: 'internet', edge: 'net', text: 'Сообщение пакетами летит через интернет в дата-центр.' },
      { node: 'datacenter', text: 'Балансировщик выбирает кластер со свободными видеокартами.' },
      { node: 'server', text: 'Запрос попадает на сервер, в котором несколько GPU.' },
      { node: 'gpu', text: 'Видеокарты держат веса модели в памяти и считают ответ.' },
      { node: 'claude', text: 'Claude пишет ответ токен за токеном и сразу стримит его вам.' },
      { node: 'workspace', text: 'Для работы с файлами и кодом Claude использует своё рабочее место.' },
      { node: 'github', edge: 'to-github', text: 'Готовый код уходит на GitHub.' },
      { node: 'railway', edge: 'to-railway', text: 'Railway забирает код с GitHub и запускает его круглосуточно.' },
      { node: 'laptop', edge: 'to-laptop', text: 'Через десктоп-приложение Claude работает и с папками на ноутбуке.' },
    ],
  },
  {
    id: 'project-path',
    title: 'Путь проекта',
    short: 'Путь проекта',
    lead: 'Как код попадает на хостинг и как бот отвечает людям. Сверху — чат по подписке, посередине — модель по API-ключу.',
    viewBox: '0 0 680 596',
    boxes: [
      { node: 'subscription', x: 20,  y: 30,  w: 140, h: 56, tone: 'purple', label: 'Claude-чат', subtitle: 'по подписке' },
      { node: 'github',       x: 270, y: 30,  w: 140, h: 56, tone: 'teal',   subtitle: 'хранит код' },
      { node: 'secrets',      x: 20,  y: 150, w: 140, h: 56, tone: 'teal',   subtitle: 'ключи и пароли' },
      { node: 'railway',      x: 270, y: 150, w: 140, h: 56, tone: 'teal',   subtitle: 'запускает 24/7' },
      { node: 'logs',         x: 520, y: 150, w: 140, h: 56, tone: 'teal',   label: 'Логи' },
      { node: 'api',          x: 20,  y: 270, w: 140, h: 56, tone: 'purple', label: 'ИИ-модель', subtitle: 'по API-ключу' },
      { node: 'bot',          x: 270, y: 270, w: 140, h: 56, tone: 'teal' },
      { node: 'database',     x: 520, y: 270, w: 140, h: 56, tone: 'teal',   subtitle: 'Postgres, SQLite' },
      { node: 'telegram',     x: 270, y: 390, w: 140, h: 56, tone: 'neutral' },
      { node: 'channels',     x: 520, y: 390, w: 140, h: 56, tone: 'neutral', label: 'WhatsApp, сайт' },
      { node: 'you',          x: 270, y: 510, w: 140, h: 56, tone: 'neutral', label: 'Люди', subtitle: 'пишут боту' },
    ],
    edges: [
      { id: 'push',    x1: 160, y1: 58,  x2: 266, y2: 58,  label: 'Git Push', labelX: 176, labelY: 44, labelNode: 'git-push' },
      { id: 'deploy',  x1: 340, y1: 86,  x2: 340, y2: 146, label: 'Автодеплой', labelX: 352, labelY: 116, labelNode: 'autodeploy' },
      { id: 'env',     x1: 160, y1: 178, x2: 266, y2: 178 },
      { id: 'logs',    x1: 410, y1: 178, x2: 516, y2: 178 },
      { id: 'run',     x1: 340, y1: 206, x2: 340, y2: 266 },
      { id: 'request', x1: 270, y1: 288, x2: 164, y2: 288, label: 'API-запрос', labelX: 176, labelY: 274, labelNode: 'api-request' },
      { id: 'stream',  x1: 160, y1: 310, x2: 266, y2: 310, label: 'Стриминг ответа', labelX: 164, labelY: 326, labelNode: 'streaming' },
      { id: 'db',      x1: 414, y1: 298, x2: 516, y2: 298, both: true, label: 'Запрос в БД', labelX: 424, labelY: 284, labelNode: 'db-query' },
      { id: 'updates', x1: 340, y1: 330, x2: 340, y2: 386, both: true, label: 'Webhook / Polling', labelX: 352, labelY: 358, labelNode: 'webhook' },
      { id: 'people',  x1: 340, y1: 450, x2: 340, y2: 506, both: true },
    ],
    texts: [{ x: 465, y: 418, text: 'или' }],
    steps: [
      { node: 'subscription', text: 'Вы ставите задачу Claude по подписке, и он пишет код бота.' },
      { node: 'git-push', edge: 'push', text: 'Claude делает git push — код уходит на GitHub.' },
      { node: 'autodeploy', edge: 'deploy', text: 'Railway видит пуш в main, собирает и выкатывает новую версию.' },
      { node: 'secrets', edge: 'env', text: 'При запуске бот получает ключи из переменных Railway, а не из кода.' },
      { node: 'bot', edge: 'run', text: 'Бот работает на Railway круглосуточно и ждёт сообщений.' },
      { node: 'you', edge: 'people', text: 'Человек пишет боту в Telegram.' },
      { node: 'webhook', edge: 'updates', text: 'Telegram передаёт сообщение боту вебхуком.' },
      { node: 'db-query', edge: 'db', text: 'Бот достаёт из базы историю этого клиента.' },
      { node: 'api-request', edge: 'request', text: 'Бот отправляет модели инструкцию, историю и вопрос, приложив API-ключ.' },
      { node: 'streaming', edge: 'stream', text: 'Модель стримит ответ, бот сохраняет его в базу и отвечает человеку.' },
      { node: 'logs', edge: 'logs', text: 'Каждый шаг и каждая ошибка попадают в логи Railway.' },
    ],
  },
];
