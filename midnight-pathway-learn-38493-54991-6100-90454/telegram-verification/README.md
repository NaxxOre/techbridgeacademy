**Overview**
This project verifies a user by linking their Telegram chat ID to their email using a short-lived token. The token is created in the UI, stored in Supabase, and then redeemed by a Telegram bot webhook when the user sends `/start <token>` or pastes the token in chat. Once the webhook marks the record as `verified`, the UI allows login or signup to continue.

**Flow Summary (Current App)**
1. The UI creates a random token and inserts a `telegram_verifications` row with `status = pending` and a 15 minute expiry. See `src/components/AuthModal.tsx`.
2. The UI opens a Telegram deep link `tg://resolve?domain=<bot>&start=<token>` and starts polling `telegram_verifications` every 4 seconds for `status` changes.
3. The Telegram webhook in `api/telegram-webhook.ts` receives the update, extracts the token, validates it, checks expiration, optionally enforces username match, and prevents linking the same email to a different chat ID.
4. On success, the webhook updates the row to `verified` and stores `chat_id`, `tg_username`, and `verified_at`.
5. The UI sees `status = verified` and allows the auth flow to continue. If `status = mismatch` or the token expires, the UI resets.
6. A cleanup job in `api/telegram-notify-cleanup.ts` removes old pending or failed verification rows and old notification logs.
7. `api/telegram-notify.ts` uses the verified `chat_id` to send Telegram notifications later.

**Environment Variables Used**
1. `TELEGRAM_BOT_TOKEN` for sending messages and verifying webhook calls.
2. `TELEGRAM_WEBHOOK_SECRET` for Telegram webhook secret header validation.
3. `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` for server-side database access.
4. `VITE_TELEGRAM_BOT_USERNAME` for client deep links.

**Files In This Template Folder**
1. `telegram-verification/schema.sql` creates the table and indexes.
2. `telegram-verification/server/telegram-webhook.ts` is a Supabase-based webhook template.
3. `telegram-verification/client/telegramVerification.ts` provides client helpers for token creation and polling.

**How To Adapt For A New App**
1. Create a Telegram bot with BotFather and set the webhook to your API endpoint.
2. Apply `telegram-verification/schema.sql` to your database.
3. Add the env vars listed above to your server and client.
4. Use `createTelegramVerification` in `telegram-verification/client/telegramVerification.ts` to create tokens.
5. Start polling with `startTelegramVerificationPolling` and unlock signup/login only when the status is `verified`.
6. Drop `telegram-verification/server/telegram-webhook.ts` into your serverless API route and deploy.

**Notes**
1. The webhook assumes a table named `telegram_verifications`.
2. If you do not use Supabase, replace the queries in the webhook and client helpers with your own storage calls.
3. If you want to enforce Telegram username matching, keep `tg_username` and the mismatch logic.
