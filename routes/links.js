// Ресурс «посилання»: /api/links і /api/links/:code
const express = require('express');
const db = require('../db');
const {
  ApiError, requireObject, rejectUnknownFields, validateUrl, validateAlias, generateCode,
} = require('../validation');

const router = express.Router();

// Стовпці бази → поля JSON (snake_case у базі, camelCase в API)
const COLUMNS = 'code, url, created_at AS "createdAt", clicks';
const MAX_ATTEMPTS = 5; // скільки разів пробуємо новий код, якщо випадковий уже зайнятий

// Рядок з бази → об'єкт відповіді: додаємо повну коротку адресу
function toLink(row) {
  return {
    code: row.code,
    url: row.url,
    shortUrl: `${process.env.PUBLIC_URL}/${row.code}`,
    createdAt: row.createdAt,
    clicks: row.clicks,
  };
}

// INSERT, який при збігу коду нічого не робить і повертає null замість помилки
function insertLink(code, url) {
  return db.oneOrNone(
    `INSERT INTO links (code, url) VALUES ($1, $2)
     ON CONFLICT (code) DO NOTHING
     RETURNING ${COLUMNS}`,
    [code, url],
  );
}

async function findLink(code) {
  const row = await db.oneOrNone(`SELECT ${COLUMNS} FROM links WHERE code = $1`, [code]);
  if (!row) {
    throw new ApiError(404, 'NOT_FOUND', `Посилання з кодом «${code}» не існує`);
  }
  return row;
}

// POST /api/links — створити коротке посилання
router.post('/', async (req, res) => {
  requireObject(req.body);
  rejectUnknownFields(req.body, ['url', 'alias']);
  const url = validateUrl(req.body.url);

  let row = null;
  if (req.body.alias !== undefined) {
    const alias = validateAlias(req.body.alias);
    row = await insertLink(alias, url);
    if (!row) {
      throw new ApiError(409, 'ALIAS_TAKEN', `alias «${alias}» уже зайнятий`);
    }
  } else {
    for (let attempt = 0; attempt < MAX_ATTEMPTS && !row; attempt++) {
      row = await insertLink(generateCode(), url);
    }
    if (!row) {
      throw new Error('Не вдалося згенерувати унікальний код');
    }
  }

  res.status(201).location(`/api/links/${row.code}`).json(toLink(row));
});

// GET /api/links — усі посилання, новіші першими
router.get('/', async (req, res) => {
  const rows = await db.any(`SELECT ${COLUMNS} FROM links ORDER BY created_at DESC, code`);
  res.json(rows.map(toLink));
});

// GET /api/links/:code — одне посилання
router.get('/:code', async (req, res) => {
  const row = await findLink(req.params.code);
  res.json(toLink(row));
});

// PATCH /api/links/:code — змінити цільову адресу (лише поле url)
router.patch('/:code', async (req, res) => {
  requireObject(req.body);
  rejectUnknownFields(req.body, ['url']);
  const url = validateUrl(req.body.url);

  const row = await db.oneOrNone(
    `UPDATE links SET url = $2 WHERE code = $1 RETURNING ${COLUMNS}`,
    [req.params.code, url],
  );
  if (!row) {
    throw new ApiError(404, 'NOT_FOUND', `Посилання з кодом «${req.params.code}» не існує`);
  }
  res.json(toLink(row));
});

// DELETE /api/links/:code — видалити
router.delete('/:code', async (req, res) => {
  const result = await db.result('DELETE FROM links WHERE code = $1', [req.params.code]);
  if (result.rowCount === 0) {
    throw new ApiError(404, 'NOT_FOUND', `Посилання з кодом «${req.params.code}» не існує`);
  }
  res.sendStatus(204);
});

module.exports = router;
