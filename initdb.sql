-- Таблиця коротких посилань.
-- Скрипт виконується лише один раз: коли PostgreSQL створює порожню базу в томі db-data.
CREATE TABLE links (
    -- короткий код: згенерований сервером або alias користувача; він же ключ
    code       VARCHAR(32)  PRIMARY KEY
               CHECK (code ~ '^[A-Za-z0-9_-]{3,32}$'),
    -- оригінальна (довга) адреса
    url        TEXT         NOT NULL
               CHECK (char_length(url) <= 2048),
    -- коли створено; заповнює база, а не клієнт
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    -- кількість переходів; від'ємною бути не може
    clicks     INTEGER      NOT NULL DEFAULT 0
               CHECK (clicks >= 0)
);
