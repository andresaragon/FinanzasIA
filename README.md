# FinanzasIA

English | [Español](README.es.md)

FinanzasIA is an Android personal finance app for Colombia, built with Expo SDK 57, React Native, TypeScript, Zustand, and Supabase.

## Current status

- **Authentication & Dashboard:** Supabase email sign-up/sign-in and a monthly expense dashboard grouped by category in COP (`America/Bogota`, UTC−5).
- **Movements (CRUD & filters):** create, edit, and delete text expenses, filter history by month and category (including uncategorized), and inspect filtered totals in COP.
- **Monthly budgets:** create, update, and delete category spending limits per month with progress bars and 80% / 100% status alerts.
- **AI Analysis:** local month-over-month comparison (totals, percentage deltas, and per-category breakdown), OpenAI-powered monthly summaries/alerts/recommendations cached in Supabase (`ai_insights`), and free-form Q&A about the current month's expenses via a Supabase Edge Function.
- **Not yet implemented:** voice or photo expense capture and income tracking.

## Run locally

Requirements: Node.js/npm and an Expo-compatible Android device or emulator. Supabase credentials are required for authentication and data features.

```sh
npm install
npm start
npx tsc --noEmit
npm test
```

Configure `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in a local `.env` file before launching the app. Use your own Supabase project credentials; do not commit `.env`.

### Enable AI Analysis in Supabase

1. Run [`supabase/schema.sql`](supabase/schema.sql) (including the `ai_insights` table and RLS policy) in your Supabase SQL Editor.
2. Set your OpenAI API key as a server-side Supabase secret (never in the client `.env`):
   ```sh
   supabase secrets set OPENAI_API_KEY="your-openai-api-key"
   # Optional: override the default model (gpt-4o-mini)
   supabase secrets set OPENAI_MODEL="gpt-4o-mini"
   ```
3. Deploy the Edge Function:
   ```sh
   supabase functions deploy analizar-gastos
   ```

## Project structure

- `src/screens/` — login, monthly dashboard, movements (CRUD + filters), budgets, and AI analysis screens.
- `src/lib/` — Supabase client, COP formatting, validation, monthly summaries, month-over-month analysis, budgets, movement filters, and AI Edge Function client.
- `src/store/` — Zustand state and Supabase operations.
- `src/types/` — shared TypeScript types.
- `supabase/schema.sql` — database schema, row-level security policies, `ai_insights` cache table, and default global categories.
- `supabase/functions/analizar-gastos/` — Deno Edge Function connecting authenticated users to OpenAI.
- `__tests__/` — Jest and React Native Testing Library unit and screen test suites.

## License

MIT. See [LICENSE](LICENSE).
