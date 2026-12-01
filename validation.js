// Перевірка вхідних даних, генерація коду і помилки API.
const crypto = require('crypto');

// Помилка з кодом стану: обробник помилок у server.js перетворює її на JSON-відповідь
class ApiError extends Error {
  constructor(status, error, message) {
    super(message);
    this.status = status; // код стану HTTP: 400, 404, 409...
    this.error = error;   // короткий машинний код: VALIDATION_ERROR, NOT_FOUND...
  }
}

const MAX_URL_LENGTH = 2048;
const CODE_PATTERN = /^[A-Za-z0-9_-]{3,32}$/;
// Шляхи сервера, які не можна зайняти як alias (порівнюємо без урахування регістру,
// бо маршрути Express теж нечутливі до регістру)
const RESERVED = ['api', 'docs', 'health'];

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const GENERATED_LENGTH = 6;

// Тіло запиту має бути JSON-об'єктом; без Content-Type: application/json
// express.json() його не розбирає і req.body лишається undefined
function requireObject(body) {
  if (body === undefined || body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'VALIDATION_ERROR',
      'Тіло запиту має бути JSON-об\'єктом із заголовком Content-Type: application/json');
  }
}

// Поля, які формує лише сервер, або просто невідомі поля — відхиляємо
function rejectUnknownFields(body, allowed) {
  const extra = Object.keys(body).filter((key) => !allowed.includes(key));
  if (extra.length > 0) {
    throw new ApiError(400, 'VALIDATION_ERROR',
      `Недозволені поля: ${extra.join(', ')}. Дозволено: ${allowed.join(', ')}`);
  }
}

// Цільова адреса: лише http/https, без логіна й пароля, не довша за 2048 символів
// і не на сам сервіс (інакше вийде нескінченне перенаправлення)
function validateUrl(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Поле url обов\'язкове і має бути рядком');
  }
  if (value.length > MAX_URL_LENGTH) {
    throw new ApiError(400, 'VALIDATION_ERROR', `Адреса довша за ${MAX_URL_LENGTH} символів`);
  }
  let parsed;
  try {
    parsed = new URL(value.trim());
  } catch {
    throw new ApiError(400, 'VALIDATION_ERROR', `«${value}» не є адресою`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Дозволені лише адреси http:// і https://');
  }
  if (parsed.username || parsed.password) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Адреса не може містити логін чи пароль');
  }
  if (parsed.origin === new URL(process.env.PUBLIC_URL).origin) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Не можна скорочувати адреси самого сервісу');
  }
  return parsed.href;
}

function validateAlias(value) {
  if (typeof value !== 'string' || !CODE_PATTERN.test(value)) {
    throw new ApiError(400, 'VALIDATION_ERROR',
      'alias: від 3 до 32 символів, лише латинські літери, цифри, «-» і «_»');
  }
  if (RESERVED.includes(value.toLowerCase())) {
    throw new ApiError(400, 'VALIDATION_ERROR', `alias «${value}» зарезервований сервісом`);
  }
  return value;
}

// Чи може рядок взагалі бути кодом (щоб не ходити в базу з /favicon.ico тощо)
function isCode(value) {
  return CODE_PATTERN.test(value);
}

// Випадковий код із 6 символів: 62^6 ≈ 56,8 млрд варіантів.
// crypto.randomInt — криптостійкий генератор, коди не можна передбачити
function generateCode() {
  let code = '';
  for (let i = 0; i < GENERATED_LENGTH; i++) {
    code += ALPHABET[crypto.randomInt(ALPHABET.length)];
  }
  return code;
}

module.exports = {
  ApiError, requireObject, rejectUnknownFields, validateUrl, validateAlias, isCode, generateCode,
};
