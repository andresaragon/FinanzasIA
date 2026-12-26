// Supabase Edge Function: analizar-gastos
// Ejecuta análisis financiero mensual y consultas libres sobre gastos usando OpenAI.
// Requiere el secreto OPENAI_API_KEY configurado en Supabase (`supabase secrets set OPENAI_API_KEY=...`).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type ModoSolicitud = 'resumen' | 'pregunta';

type SolicitudAnalisis = {
  modo?: ModoSolicitud;
  mes?: string;
  pregunta?: string;
  contexto?: Record<string, unknown>;
};

type RespuestaResumenModelo = {
  resumen?: unknown;
  alertas?: unknown;
  recomendaciones?: unknown;
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function normalizarListaTexto(valor: unknown, maximo = 6): string[] {
  if (!Array.isArray(valor)) return [];
  return valor
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim())
    .slice(0, maximo);
}

async function llamarOpenAI(params: {
  apiKey: string;
  model: string;
  systemPrompt: string;
  userPrompt: string;
  jsonMode: boolean;
}): Promise<string> {
  const payload: Record<string, unknown> = {
    model: params.model,
    temperature: 0.3,
    messages: [
      { role: 'system', content: params.systemPrompt },
      { role: 'user', content: params.userPrompt },
    ],
  };

  if (params.jsonMode) {
    payload.response_format = { type: 'json_object' };
  }

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const detalle = await res.text().catch(() => '');
    throw new Error(`OpenAI devolvió HTTP ${res.status}${detalle ? `: ${detalle.slice(0, 200)}` : ''}`);
  }

  const data = await res.json();
  const contenido = data?.choices?.[0]?.message?.content;
  if (typeof contenido !== 'string' || !contenido.trim()) {
    throw new Error('OpenAI no devolvió contenido en la respuesta.');
  }
  return contenido.trim();
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Método no permitido. Usa POST.' }, 405);
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return jsonResponse({ error: 'Falta el encabezado Authorization.' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const openaiApiKey = Deno.env.get('OPENAI_API_KEY');
  const openaiModel = Deno.env.get('OPENAI_MODEL') || 'gpt-4o-mini';

  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse({ error: 'Faltan variables de entorno de Supabase en el servidor.' }, 500);
  }

  if (!openaiApiKey) {
    return jsonResponse(
      { error: 'Falta configurar OPENAI_API_KEY en los secretos de Supabase.' },
      500
    );
  }

  // Cliente con el JWT del usuario: respeta RLS en ai_insights.
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return jsonResponse({ error: 'Sesión inválida o expirada.' }, 401);
  }

  let body: SolicitudAnalisis;
  try {
    body = (await req.json()) as SolicitudAnalisis;
  } catch {
    return jsonResponse({ error: 'El cuerpo de la solicitud no es un JSON válido.' }, 400);
  }

  const modo: ModoSolicitud = body.modo === 'pregunta' ? 'pregunta' : 'resumen';
  const mes =
    typeof body.mes === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(body.mes) ? body.mes : null;
  if (!mes) {
    return jsonResponse({ error: 'Debes indicar un mes válido en formato YYYY-MM.' }, 400);
  }

  if (!body.contexto || typeof body.contexto !== 'object' || Array.isArray(body.contexto)) {
    return jsonResponse({ error: 'Falta el contexto de gastos del mes.' }, 400);
  }

  const contextoJson = JSON.stringify(body.contexto);
  const MAX_CONTEXTO_BYTES = 30_000;
  if (new TextEncoder().encode(contextoJson).length > MAX_CONTEXTO_BYTES) {
    return jsonResponse(
      { error: 'El contexto de gastos excede el tamaño máximo permitido (30 KB).' },
      413
    );
  }

  try {
    if (modo === 'pregunta') {
      const pregunta = typeof body.pregunta === 'string' ? body.pregunta.trim() : '';
      if (!pregunta) {
        return jsonResponse({ error: 'Escribe una pregunta sobre tus gastos.' }, 400);
      }
      if (pregunta.length > 500) {
        return jsonResponse({ error: 'La pregunta supera el máximo de 500 caracteres.' }, 400);
      }

      const systemPrompt = [
        'Eres un asesor de finanzas personales para Colombia dentro de la app FinanzasIA.',
        'Responde en español claro, directo y práctico, usando pesos colombianos (COP) con punto de miles (ej. $120.000).',
        'Basa tu respuesta exclusivamente en los datos JSON del usuario; si falta información, dilo con honestidad.',
        'No inventes cifras ni des asesoría tributaria/legal profesional.',
        'Mantén la respuesta breve (máximo 150 palabras).',
      ].join(' ');

      const userPrompt = `Datos financieros del mes ${mes}:\n${contextoJson}\n\nPregunta del usuario:\n${pregunta}`;

      const respuesta = await llamarOpenAI({
        apiKey: openaiApiKey,
        model: openaiModel,
        systemPrompt,
        userPrompt,
        jsonMode: false,
      });

      return jsonResponse({
        respuesta,
        modelo: openaiModel,
        respondidoEn: new Date().toISOString(),
      });
    }

    // modo === 'resumen'
    const systemPrompt = [
      'Eres un asesor de finanzas personales para Colombia dentro de la app FinanzasIA.',
      'Analiza el resumen mensual de gastos (en pesos colombianos COP) y responde ÚNICAMENTE un objeto JSON válido con estas claves exactas:',
      '- "resumen": string (2 a 3 frases claras sobre el comportamiento del mes y la comparación contra el mes anterior, con cifras en COP como $120.000).',
      '- "alertas": array de 0 a 3 strings cortos señalando aumentos notables, concentración excesiva en una categoría o presupuestos cerca/por encima del límite.',
      '- "recomendaciones": array de 2 a 4 strings accionables y concretos adaptados a Colombia para mejorar el ahorro el próximo mes.',
      'No inventes datos fuera del JSON recibido.',
    ].join(' ');

    const userPrompt = `Analiza estos datos financieros del mes ${mes}:\n${contextoJson}`;

    const raw = await llamarOpenAI({
      apiKey: openaiApiKey,
      model: openaiModel,
      systemPrompt,
      userPrompt,
      jsonMode: true,
    });

    let parsed: RespuestaResumenModelo;
    try {
      parsed = JSON.parse(raw) as RespuestaResumenModelo;
    } catch {
      parsed = { resumen: raw, alertas: [], recomendaciones: [] };
    }

    const resumen =
      typeof parsed.resumen === 'string' && parsed.resumen.trim()
        ? parsed.resumen.trim()
        : 'No se pudo generar un resumen detallado con los datos actuales.';
    const alertas = normalizarListaTexto(parsed.alertas, 4);
    const recomendaciones = normalizarListaTexto(parsed.recomendaciones, 5);
    const generadoEn = new Date().toISOString();

    const { error: upsertError } = await supabase.from('ai_insights').upsert(
      {
        user_id: user.id,
        mes,
        resumen,
        alertas,
        recomendaciones,
        modelo: openaiModel,
        generado_en: generadoEn,
      },
      { onConflict: 'user_id,mes' }
    );

    if (upsertError) {
      console.error('Error guardando ai_insights:', upsertError.message);
    }

    return jsonResponse({
      mes,
      resumen,
      alertas,
      recomendaciones,
      modelo: openaiModel,
      generadoEn,
    });
  } catch (err) {
    const mensaje = err instanceof Error ? err.message : 'Error inesperado al consultar la IA.';
    return jsonResponse({ error: mensaje }, 502);
  }
});
