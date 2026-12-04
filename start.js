// Точка входа для Railway: `npm start` запускает этот файл.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from './server.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT) || 3000;
const server = createServer(path.join(here, 'public'));

server.listen(port, '0.0.0.0', () => {
  console.log(`Учебник открыт: http://localhost:${port}`);
});

// Railway при перезапуске шлёт SIGTERM — закрываемся аккуратно.
process.on('SIGTERM', () => server.close(() => process.exit(0)));
