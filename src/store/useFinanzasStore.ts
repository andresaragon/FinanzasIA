import { create } from 'zustand';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { construirContextoAnalisisIA } from '../lib/analisis';
import { consultarGastosIA, solicitarAnalisisIA } from '../lib/ia';
import type { Categoria, ConsultaIA, Gasto, InsightIA, Presupuesto } from '../types';

type FinanzasState = {
  session: Session | null;
  cargando: boolean;
  error: string | null;
  gastos: Gasto[];
  categorias: Categoria[];
  presupuestos: Presupuesto[];
  insightIA: InsightIA | null;
  analizandoIA: boolean;
  consultandoIA: boolean;
  errorIA: string | null;
  ultimaConsultaIA: ConsultaIA | null;

  inicializarSesion: () => Promise<void>;
  cerrarSesion: () => Promise<void>;
  cargar: () => Promise<void>;
  agregarGasto: (gasto: Omit<Gasto, 'id' | 'userId' | 'creadoEn'>) => Promise<boolean>;
  actualizarGasto: (
    id: string,
    cambios: Pick<Gasto, 'monto' | 'descripcion' | 'categoriaId'>
  ) => Promise<boolean>;
  eliminarGasto: (id: string) => Promise<boolean>;
  guardarPresupuesto: (presupuesto: Omit<Presupuesto, 'id'>) => Promise<boolean>;
  eliminarPresupuesto: (id: string) => Promise<boolean>;
  limpiarError: () => void;
  cargarInsight: (mes: string) => Promise<void>;
  generarAnalisisIA: (mes: string) => Promise<boolean>;
  preguntarIA: (mes: string, pregunta: string) => Promise<boolean>;
  limpiarErrorIA: () => void;
};

export const useFinanzasStore = create<FinanzasState>((set, get) => ({
  session: null,
  cargando: false,
  error: null,
  gastos: [],
  categorias: [],
  presupuestos: [],
  insightIA: null,
  analizandoIA: false,
  consultandoIA: false,
  errorIA: null,
  ultimaConsultaIA: null,

  inicializarSesion: async () => {
    const { data } = await supabase.auth.getSession();
    set({ session: data.session });
    supabase.auth.onAuthStateChange((_event, session) => {
      set({ session });
    });
  },

  cerrarSesion: async () => {
    await supabase.auth.signOut();
    set({
      session: null,
      gastos: [],
      categorias: [],
      presupuestos: [],
      insightIA: null,
      analizandoIA: false,
      consultandoIA: false,
      errorIA: null,
      ultimaConsultaIA: null,
      error: null,
    });
  },

  limpiarError: () => {
    set({ error: null });
  },

  limpiarErrorIA: () => {
    set({ errorIA: null });
  },

  cargar: async () => {
    const { session } = get();
    if (!session) return;
    set({ cargando: true });

    const [{ data: gastos }, { data: categorias }, { data: presupuestos }] = await Promise.all([
      supabase.from('expenses').select('*').order('created_at', { ascending: false }),
      supabase.from('categories').select('*'),
      supabase.from('budgets').select('*'),
    ]);

    set({
      gastos: (gastos ?? []).map(mapGasto),
      categorias: (categorias ?? []).map(mapCategoria),
      presupuestos: (presupuestos ?? []).map(mapPresupuesto),
      cargando: false,
    });
  },

  agregarGasto: async (gasto) => {
    const { session } = get();
    if (!session) return false;

    const { error } = await supabase.from('expenses').insert({
      user_id: session.user.id,
      monto: gasto.monto,
      descripcion: gasto.descripcion,
      categoria_id: gasto.categoriaId,
      origen: gasto.origen,
    });

    if (error) {
      set({ error: error.message });
      return false;
    }

    set({ error: null });
    await get().cargar();
    return true;
  },

  actualizarGasto: async (id, cambios) => {
    const { session } = get();
    if (!session) return false;

    const { error } = await supabase
      .from('expenses')
      .update({
        monto: cambios.monto,
        descripcion: cambios.descripcion,
        categoria_id: cambios.categoriaId,
      })
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      return false;
    }

    set({ error: null });
    await get().cargar();
    return true;
  },

  eliminarGasto: async (id) => {
    const { session } = get();
    if (!session) return false;

    const { error } = await supabase.from('expenses').delete().eq('id', id);

    if (error) {
      set({ error: error.message });
      return false;
    }

    set({ error: null });
    await get().cargar();
    return true;
  },

  guardarPresupuesto: async (presupuesto) => {
    const { session, presupuestos } = get();
    if (!session) return false;

    const existente = presupuestos.find(
      (p) => p.categoriaId === presupuesto.categoriaId && p.mes === presupuesto.mes
    );

    const { error } = existente
      ? await supabase
          .from('budgets')
          .update({ monto_limite: presupuesto.montoLimite })
          .eq('id', existente.id)
      : await supabase.from('budgets').insert({
          user_id: session.user.id,
          categoria_id: presupuesto.categoriaId,
          monto_limite: presupuesto.montoLimite,
          mes: presupuesto.mes,
        });

    if (error) {
      set({ error: error.message });
      return false;
    }

    set({ error: null });
    await get().cargar();
    return true;
  },

  eliminarPresupuesto: async (id) => {
    const { session } = get();
    if (!session) return false;

    const { error } = await supabase.from('budgets').delete().eq('id', id);

    if (error) {
      set({ error: error.message });
      return false;
    }

    set({ error: null });
    await get().cargar();
    return true;
  },

  cargarInsight: async (mes) => {
    const { session } = get();
    if (!session) return;

    const tabla = supabase.from('ai_insights');
    if (!tabla) return;

    const { data, error } = await tabla
      .select('*')
      .eq('mes', mes)
      .maybeSingle();

    if (error) {
      return;
    }

    set({ insightIA: data ? mapInsight(data) : null });
  },

  generarAnalisisIA: async (mes) => {
    const { session, gastos, categorias, presupuestos, analizandoIA } = get();
    if (!session || analizandoIA) return false;

    const contexto = construirContextoAnalisisIA(gastos, categorias, presupuestos, mes);
    if (contexto.cantidadGastosActual === 0) {
      set({ errorIA: 'Registra al menos un gasto en este mes para generar el análisis.' });
      return false;
    }

    set({ analizandoIA: true, errorIA: null });
    try {
      const insight = await solicitarAnalisisIA({ mes, contexto });
      set({ insightIA: insight, analizandoIA: false, errorIA: null });
      return true;
    } catch (err) {
      const mensaje =
        err instanceof Error ? err.message : 'No se pudo generar el análisis con IA.';
      set({ errorIA: mensaje, analizandoIA: false });
      return false;
    }
  },

  preguntarIA: async (mes, pregunta) => {
    const { session, gastos, categorias, presupuestos, consultandoIA } = get();
    if (!session || consultandoIA) return false;

    const preguntaLimpia = pregunta.trim();
    if (!preguntaLimpia) {
      set({ errorIA: 'Escribe una pregunta sobre tus gastos.' });
      return false;
    }

    const contexto = construirContextoAnalisisIA(gastos, categorias, presupuestos, mes);
    if (contexto.cantidadGastosActual === 0) {
      set({ errorIA: 'Registra al menos un gasto en este mes para consultar con la IA.' });
      return false;
    }

    set({ consultandoIA: true, errorIA: null });
    try {
      const consulta = await consultarGastosIA({
        mes,
        pregunta: preguntaLimpia,
        contexto,
      });
      set({ ultimaConsultaIA: consulta, consultandoIA: false, errorIA: null });
      return true;
    } catch (err) {
      const mensaje =
        err instanceof Error ? err.message : 'No se pudo responder tu consulta con IA.';
      set({ errorIA: mensaje, consultandoIA: false });
      return false;
    }
  },
}));

function mapGasto(row: any): Gasto {
  return {
    id: row.id,
    userId: row.user_id,
    monto: Number(row.monto),
    descripcion: row.descripcion,
    categoriaId: row.categoria_id,
    origen: row.origen,
    creadoEn: row.created_at,
  };
}

function mapCategoria(row: any): Categoria {
  return { id: row.id, nombre: row.nombre, icono: row.icono };
}

function mapPresupuesto(row: any): Presupuesto {
  return {
    id: row.id,
    categoriaId: row.categoria_id,
    montoLimite: Number(row.monto_limite),
    mes: row.mes,
  };
}

function mapInsight(row: any): InsightIA {
  return {
    mes: row.mes,
    resumen: String(row.resumen ?? ''),
    alertas: Array.isArray(row.alertas) ? row.alertas.map(String) : [],
    recomendaciones: Array.isArray(row.recomendaciones) ? row.recomendaciones.map(String) : [],
    modelo: row.modelo ?? null,
    generadoEn: row.generado_en,
  };
}
