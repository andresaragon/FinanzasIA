# Edge Function: `analizar-gastos`

Genera análisis mensuales de gastos y responde consultas libres usando **OpenAI**, guardando el último análisis de cada mes en la tabla `ai_insights` (con RLS por `user_id`).

## Requisitos previos

1. Ejecuta la tabla `ai_insights` y su política RLS desde [`supabase/schema.sql`](../../schema.sql) en el **SQL Editor** de tu proyecto Supabase.
2. Configura tu clave de OpenAI como secreto en Supabase (nunca la pongas en `.env` del cliente):

```sh
supabase secrets set OPENAI_API_KEY="tu-clave-de-openai"
# Opcional: cambiar el modelo (por defecto usa gpt-4o-mini)
supabase secrets set OPENAI_MODEL="gpt-4o-mini"
```

3. Despliega la función:

```sh
supabase functions deploy analizar-gastos
```

## Modos soportados

- `modo: "resumen"` (por defecto): analiza el contexto mensual, guarda el resultado en `ai_insights` y devuelve `{ mes, resumen, alertas, recomendaciones, modelo, generadoEn }`.
- `modo: "pregunta"`: responde una pregunta puntual sobre los gastos del mes y devuelve `{ respuesta, modelo, respondidoEn }`.
