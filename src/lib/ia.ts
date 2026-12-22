import type { ConsultaIA, InsightIA } from '../types';
import type { ContextoAnalisisIA } from './analisis';
import { supabase } from './supabase';

const NOMBRE_FUNCION = 'analizar-gastos';

function normalizarLista(valor: unknown): string[] {
  if (!Array.isArray(valor)) return [];
  return valor
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim());
}

async function extraerMensajeError(error: unknown, data: unknown): Promise<string> {
  if (data && typeof data === 'object' && 'error' in data && typeof (data as any).error === 'string') {
    return (data as any).error;
  }

  if (error && typeof error === 'object') {
    const errObj = error as { message?: string; context?: Response };
    if (errObj.context && typeof errObj.context.json === 'function') {
      try {
        const body = await errObj.context.json();
        if (body && typeof body.error === 'string') {
          return body.error;
        }
      } catch {
        // Ignorar si el cuerpo de error no es JSON
      }
    }
    if (typeof errObj.message === 'string' && errObj.message.trim()) {
      return errObj.message;
    }
  }

  return 'No se pudo completar el análisis con IA. Intenta nuevamente.';
}

export async function solicitarAnalisisIA(params: {
  mes: string;
  contexto: ContextoAnalisisIA;
}): Promise<InsightIA> {
  const { data, error } = await supabase.functions.invoke(NOMBRE_FUNCION, {
    body: {
      modo: 'resumen',
      mes: params.mes,
      contexto: params.contexto,
    },
  });

  if (error || !data || typeof data !== 'object' || typeof (data as any).resumen !== 'string') {
    const mensaje = await extraerMensajeError(error, data);
    throw new Error(mensaje);
  }

  const payload = data as Record<string, unknown>;
  return {
    mes: typeof payload.mes === 'string' ? payload.mes : params.mes,
    resumen: String(payload.resumen).trim(),
    alertas: normalizarLista(payload.alertas),
    recomendaciones: normalizarLista(payload.recomendaciones),
    modelo: typeof payload.modelo === 'string' ? payload.modelo : null,
    generadoEn:
      typeof payload.generadoEn === 'string' ? payload.generadoEn : new Date().toISOString(),
  };
}

export async function consultarGastosIA(params: {
  mes: string;
  pregunta: string;
  contexto: ContextoAnalisisIA;
}): Promise<ConsultaIA> {
  const preguntaLimpia = params.pregunta.trim();
  const { data, error } = await supabase.functions.invoke(NOMBRE_FUNCION, {
    body: {
      modo: 'pregunta',
      mes: params.mes,
      pregunta: preguntaLimpia,
      contexto: params.contexto,
    },
  });

  if (error || !data || typeof data !== 'object' || typeof (data as any).respuesta !== 'string') {
    const mensaje = await extraerMensajeError(error, data);
    throw new Error(mensaje);
  }

  const payload = data as Record<string, unknown>;
  return {
    pregunta: preguntaLimpia,
    respuesta: String(payload.respuesta).trim(),
    modelo: typeof payload.modelo === 'string' ? payload.modelo : null,
    respondidoEn:
      typeof payload.respondidoEn === 'string' ? payload.respondidoEn : new Date().toISOString(),
  };
}
