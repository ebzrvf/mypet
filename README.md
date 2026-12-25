# MyPet — Uzbekistan Telegram Mini App (v5: Telegram Auth + Dark Theme)

- **4 вкладки:** `Home`, `Houses`, `Animals`, **`Account`** (внутри `Account` находятся Telegram-профиль, переключатель темы, контакты `gov.uz`, справочник прививок и экспорт).
- **100% вход через Telegram (Способ 1):**
  - Внутри Telegram Mini App — автоматическая проверка `Telegram.WebApp.initData` на сервере (HMAC-SHA256).
  - В обычном браузере — синяя кнопка **Telegram Login Widget**.
- **Две темы:** белая + зелёная (по умолчанию) и тёмно-серая + зелёная (шильдик в шапке и переключатель в `Account`).
- **Офлайн + облако:** мгновенное сохранение в `localStorage` + автоматическая двусторонняя синхронизация с Supabase.

## Запуск Telegram-логина и базы Supabase (один раз)

1. Создай бесплатный проект на [supabase.com](https://supabase.com).
2. В **SQL Editor** выполни весь файл `supabase/schema.sql`.
3. Установи Supabase CLI на Mac (`brew install supabase/tap/supabase`), войди и задеплой серверную функцию:
   ```bash
   supabase login
   supabase link --project-ref ТВОЙ_PROJECT_REF
   supabase secrets set TELEGRAM_BOT_TOKEN="ТОКЕН_ОТ_BOTFATHER"
   supabase functions deploy telegram-auth --no-verify-jwt
   ```
4. В **@BotFather** выполни `/setdomain` → выбери `@mypet_uz_bot` → укажи `ebzrvf.github.io` (нужно для входа из обычного браузера).
5. Открой **Project Settings → API** в Supabase и вставь **Project URL** и **anon public key** в `assets/js/config.js`:
   ```js
   window.MYPET_CONFIG = {
     BOT_USERNAME: 'mypet_uz_bot',
     SUPABASE_URL: 'https://ТВОЙ_PROJECT.supabase.co',
     SUPABASE_ANON_KEY: 'ТВОЙ_PUBLIC_ANON_KEY'
   };
   ```
6. Залей файлы на GitHub Pages (`main` → `/`). Готово!
