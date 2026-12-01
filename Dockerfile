# Образ з Node.js 24 на основі легкого Alpine Linux
FROM node:24-alpine

# Робоча тека всередині контейнера
WORKDIR /usr/src/app

# Спершу лише package*.json і встановлення залежностей:
# цей шар кешується і не перебудовується, якщо змінився тільки код
COPY package*.json ./
RUN npm ci --omit=dev

# Потім решта файлів проєкту (крім перелічених у .dockerignore)
COPY . .

ENV NODE_ENV=production
EXPOSE 8080

# Запускаємо не від root — менше прав, безпечніше
USER node
CMD ["node", "server.js"]
