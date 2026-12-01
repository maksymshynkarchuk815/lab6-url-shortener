// Перехід за коротким посиланням: GET /:code → 302 на оригінальну адресу
const express = require('express');
const db = require('../db');
const { ApiError, isCode } = require('../validation');

const router = express.Router();

router.get('/:code', async (req, res) => {
  const { code } = req.params;
  // Один запит і рахує перехід, і повертає адресу: лічильник збільшує сама база,
  // тому одночасні переходи не губляться
  const row = isCode(code)
    ? await db.oneOrNone('UPDATE links SET clicks = clicks + 1 WHERE code = $1 RETURNING url', [code])
    : null;
  if (!row) {
    throw new ApiError(404, 'NOT_FOUND', `Коротке посилання «${code}» не існує`);
  }
  // 302 — тимчасове перенаправлення: браузер не запам'ятовує його і щоразу
  // приходить до нас, тож кожен перехід підраховується
  res.redirect(302, row.url);
});

module.exports = router;
