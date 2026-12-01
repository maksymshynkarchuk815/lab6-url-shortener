# Сервіс скорочення посилань (ЛР № 6)

Сервіс перетворює довгу адресу на коротку (`http://localhost:8080/aB3xK9`) і перенаправляє за нею, рахуючи переходи.
Express.js 5 + PostgreSQL 17 у Docker, API описане в `openapi.yaml` (design-first).

## Запуск з нуля

Потрібен лише [Docker Desktop](https://www.docker.com/products/docker-desktop/).

1. Клонувати репозиторій і перейти в теку:
   ```
   git clone <адреса репозиторію>
   cd lab6-url-shortener
   ```
2. Створити `.env` з `.env.sample` і заповнити значення (пароль придумайте свій):
   ```
   DB_HOST=db
   DB_PORT=5432
   DB_NAME=shortener
   DB_USER=postgres
   DB_PASSWORD=<ваш пароль>
   NODE_DOCKER_PORT=8080
   PUBLIC_URL=http://localhost:8080
   ```
3. Запустити сервер і базу:
   ```
   docker compose up --build
   ```
4. Відкрити:
   - документацію Swagger UI: http://localhost:8080/docs
   - перевірку стану: http://localhost:8080/health

Зупинка: `docker compose down` (дані зберігаються в томі `db-data`).
Повне очищення бази: `docker compose down --volumes`.

## API

| Метод | Шлях | Дія | Коди |
|---|---|---|---|
| POST | `/api/links` | створити посилання `{url, alias?}` | 201, 400, 409 |
| GET | `/api/links` | усі посилання | 200 |
| GET | `/api/links/{code}` | одне посилання | 200, 404 |
| PATCH | `/api/links/{code}` | змінити адресу `{url}` | 200, 400, 404 |
| DELETE | `/api/links/{code}` | видалити | 204, 404 |
| GET | `/{code}` | перейти за посиланням | 302, 404 |
| GET | `/health` | стан сервера і бази | 200, 503 |

Помилки мають однаковий формат: `{"error": "NOT_FOUND", "message": "..."}`.

## Перевірка специфікації

```
npx @redocly/cli lint openapi.yaml
```

## Структура

```
server.js          запуск Express, middleware, Swagger UI, health check, обробка помилок
db.js              підключення до PostgreSQL (pg-promise)
validation.js      перевірка адрес і alias, генерація коду, клас ApiError
routes/links.js    /api/links — створення, перегляд, зміна, видалення
routes/redirect.js /{code} — перехід із підрахунком
openapi.yaml       специфікація API (єдине джерело правди)
initdb.sql         створення таблиці links
Dockerfile         образ сервера
compose.yaml       сервер + база
.env.sample        перелік змінних оточення без значень
test.txt           команди curl зі Swagger UI
```
