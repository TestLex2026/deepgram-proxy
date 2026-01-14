# Render.com Deployment Guide

## Quick Deploy (Recommended)

### Вариант A: Через Render CLI

```bash
cd /Users/alex/Desktop/MindLog/server
render services create web \
  --name deepgram-proxy \
  --env node \
  --buildCommand "npm install" \
  --startCommand "node index.js" \
  --envVar DEEPGRAM_API_KEY=263f89cff3497d563affe942b925fe2237cc719d
```

После деплоя Render покажет URL сервиса.

---

### Вариант B: Через Dashboard

1. Открыть: https://dashboard.render.com/create

2. Выбрать **"Web Services"** → **"New Web Service"**

3. Configure:
   - **Source**: "Without Git" (загрузить файлы)
   - **Name**: `deepgram-proxy`
   - **Runtime**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `node index.js`

4. **Environment Variables**:
   ```
   DEEPGRAM_API_KEY=263f89cff3497d563affe942b925fe2237cc719d
   ```

5. **Plan**: Free (автоматически выбран)

6. Нажать **"Create Web Service"**

---

## После деплоя

1. **Получить URL**:
   - В Render Dashboard будет показан URL типа: `https://deepgram-proxy.onrender.com`

2. **Обновить код приложения**:
   - Открыть `/Users/alex/Desktop/MindLog/utils/deepgramService.ts`
   - Строка 7: заменить на `wss://deepgram-proxy.onrender.com`

3. **Проверить работу**:
   ```bash
   curl https://deepgram-proxy.onrender.com/health
   ```

---

## Важные особенности Render Free Tier

⚠️ **Сервис "засыпает" после 15 минут неактивности**

Это значит:
- Первый запрос после сна займёт ~30-60 секунд (cold start)
- Последующие запросы будут мгновенными
- Для пользователя: первое нажатие на микрофон может требовать ожидания

**Решение проблемы cold start:**
- Можно добавить "keep alive" пинг (каждые 10 минут)
- Или апгрейднуть на платный план ($7/месяц - сервис не засыпает)

---

## Health Check

Render автоматически проверяет `/health` endpoint для мониторинга.
