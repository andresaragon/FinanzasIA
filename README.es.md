# FinanzasIA

[English](README.md) | Español

FinanzasIA es una aplicación Android de finanzas personales para Colombia, desarrollada con Expo SDK 57, React Native, TypeScript, Zustand y Supabase.

## Estado actual

- **Acceso y Tablero mensual:** registro e inicio de sesión por correo con Supabase y resumen mensual de gastos agrupado por categoría en pesos colombianos (COP, zona horaria `America/Bogota`, UTC−5).
- **Movimientos (CRUD y filtros):** crear, editar y eliminar gastos por texto, filtrar el historial por mes y categoría (incluido *Sin categoría*) y ver totales filtrados en COP.
- **Presupuestos mensuales:** crear, actualizar y eliminar límites de gasto por categoría cada mes con barras de progreso y alertas al 80 % y 100 %.
- **Análisis con IA:** comparativa local mes actual vs. mes anterior (totales, variación porcentual y desglose por categoría), resúmenes/alertas/recomendaciones en COP generados con OpenAI y almacenados en caché en Supabase (`ai_insights`), y consultas libres sobre los gastos del mes mediante una Supabase Edge Function.
- **Pendiente por implementar:** captura de gastos por voz o foto y registro de ingresos.

## Ejecutar localmente

Requisitos: Node.js/npm y un dispositivo Android o emulador compatible con Expo. Se necesitan credenciales de Supabase para usar la autenticación y los datos.

```sh
npm install
npm start
npx tsc --noEmit
npm test
```

Antes de iniciar la app, configura `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` en un archivo `.env` local. Usa las credenciales de tu propio proyecto Supabase; no subas `.env` al repositorio.

### Activar el Análisis con IA en Supabase

1. Ejecuta [`supabase/schema.sql`](supabase/schema.sql) (incluida la tabla `ai_insights` y su política RLS) en el **SQL Editor** de tu proyecto Supabase.
2. Configura tu clave de OpenAI como secreto en el servidor de Supabase (nunca en el `.env` del cliente):
   ```sh
   supabase secrets set OPENAI_API_KEY="tu-clave-de-openai"
   # Opcional: cambiar el modelo por defecto (gpt-4o-mini)
   supabase secrets set OPENAI_MODEL="gpt-4o-mini"
   ```
3. Despliega la Edge Function:
   ```sh
   supabase functions deploy analizar-gastos
   ```

## Estructura del proyecto

- `src/screens/` — pantallas de acceso, tablero mensual, movimientos (CRUD + filtros), presupuestos y análisis con IA.
- `src/lib/` — cliente de Supabase, formato COP, validación, resumen mensual, comparativa mes a mes, presupuestos, filtros de movimientos y cliente de IA.
- `src/store/` — estado Zustand y operaciones de datos con Supabase.
- `src/types/` — tipos compartidos de TypeScript.
- `supabase/schema.sql` — esquema de base de datos, políticas RLS, tabla de caché `ai_insights` y categorías globales predeterminadas.
- `supabase/functions/analizar-gastos/` — Edge Function en Deno que conecta usuarios autenticados con OpenAI.
- `__tests__/` — pruebas unitarias y de pantallas con Jest y React Native Testing Library.

## Licencia

MIT. Consulta [LICENSE](LICENSE).
