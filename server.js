// Сервіс скорочення посилань: Express 5 + PostgreSQL + Swagger UI
require('dotenv').config({ quiet: true }); // змінні з .env → process.env (у Docker їх дає env_file)

const fs = require('fs');
const path = require('path');
const express = require('express');
const YAML = require('yaml');
const swaggerUi = require('swagger-ui-express');
const db = require('./db');
const linksRouter = require('./routes/links');
const redirectRouter = require('./routes/redirect');
const { ApiError } = require('./validation');

const PORT = Number(process.env.PORT ?? 8080);

// Специфікація читається з openapi.yaml під час запуску — у коді вона не дублюється
const spec = YAML.parse(fs.readFileSync(path.join(__dirname, 'openapi.yaml'), 'utf8'));

const app = express();

// 1. Загальні middleware: журнал запитів
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    console.log(req.method, req.originalUrl, res.statusCode, `${Date.now() - start}ms`);
  });
  next();
});

// 2. Розбір тіла: JSON → req.body (лише з Content-Type: application/json)
app.use(express.json());

// 3. Маршрути. Порядок важливий: /docs, /health і /api стоять ПЕРЕД /:code,
//    інакше «docs» сприймався б як короткий код
app.use('/docs', swaggerUi.serve, swaggerUi.setup(spec));

app.get('/health', async (req, res) => {
  try {
    await db.one('SELECT 1 AS ok');
    res.json({ status: 'ok', database: 'up' });
  } catch (err) {
    console.error('Health check:', err.message);
    res.status(503).json({ status: 'error', database: 'down' });
  }
});

app.use('/api/links', linksRouter);
app.use('/', redirectRouter);

// 4. Усе, що не збіглося з жодним маршрутом
app.use((req, res) => {
  res.status(404).json({ error: 'NOT_FOUND', message: `Шлях ${req.method} ${req.path} не існує` });
});

// Помилки бази, коли вона недоступна
const DB_DOWN_CODES = ['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ETIMEDOUT', '57P01', '57P03'];

// 5. Обробник помилок (4 аргументи). Express 5 сам передає сюди помилки з async-маршрутів
app.use((err, req, res, next) => {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: err.error, message: err.message });
  }
  if (err.type === 'entity.parse.failed') { // express.json() не зміг розібрати JSON
    return res.status(400).json({ error: 'INVALID_JSON', message: 'Тіло запиту — некоректний JSON' });
  }
  if (err.status >= 400 && err.status < 500) { // інші помилки розбору тіла, напр. 413 «завелике»
    return res.status(err.status).json({ error: 'BAD_REQUEST', message: err.message });
  }
  console.error(err);
  if (DB_DOWN_CODES.includes(err.code) || /timeout|terminated/i.test(err.message)) {
    return res.status(503).json({ error: 'DB_UNAVAILABLE', message: 'База даних недоступна' });
  }
  res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Внутрішня помилка сервера' });
});

app.listen(PORT, (err) => {
  if (err) {
    console.error('Не вдалося запустити сервер:', err.message);
    process.exit(1);
  }
  console.log(`Сервер працює: ${process.env.PUBLIC_URL} (документація: ${process.env.PUBLIC_URL}/docs)`);
});
