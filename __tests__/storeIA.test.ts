jest.mock('../src/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
      onAuthStateChange: jest.fn(),
      signOut: jest.fn().mockResolvedValue({ error: null }),
    },
    from: jest.fn(),
    functions: {
      invoke: jest.fn(),
    },
  },
}));

import { supabase } from '../src/lib/supabase';
import { useFinanzasStore } from '../src/store/useFinanzasStore';

const SESION: any = { user: { id: 'u1' } };

const GASTO_OCT = {
  id: 'g1',
  userId: 'u1',
  monto: 55000,
  descripcion: 'Mercado',
  categoriaId: 'c1',
  origen: 'texto' as const,
  creadoEn: '2026-10-12T15:00:00Z',
};

const CATEGORIA = { id: 'c1', nombre: 'Alimentación', icono: 'utensils' };

beforeEach(() => {
  jest.clearAllMocks();
  useFinanzasStore.setState({
    session: SESION,
    gastos: [GASTO_OCT],
    categorias: [CATEGORIA],
    presupuestos: [],
    insightIA: null,
    analizandoIA: false,
    consultandoIA: false,
    errorIA: null,
    ultimaConsultaIA: null,
    cargando: false,
    error: null,
  });
});

describe('store IA: cargarInsight', () => {
  it('carga el análisis guardado en ai_insights para el mes solicitado', async () => {
    const maybeSingle = jest.fn().mockResolvedValue({
      data: {
        mes: '2026-10',
        resumen: 'Resumen en caché',
        alertas: ['Subió Alimentación'],
        recomendaciones: ['Cocinar más en casa'],
        modelo: 'gpt-4o-mini',
        generado_en: '2026-10-15T18:00:00Z',
      },
      error: null,
    });
    const eq = jest.fn(() => ({ maybeSingle }));
    const select = jest.fn(() => ({ eq }));
    (supabase.from as jest.Mock).mockReturnValue({ select });

    await useFinanzasStore.getState().cargarInsight('2026-10');

    expect(supabase.from).toHaveBeenCalledWith('ai_insights');
    expect(eq).toHaveBeenCalledWith('mes', '2026-10');
    expect(useFinanzasStore.getState().insightIA).toEqual({
      mes: '2026-10',
      resumen: 'Resumen en caché',
      alertas: ['Subió Alimentación'],
      recomendaciones: ['Cocinar más en casa'],
      modelo: 'gpt-4o-mini',
      generadoEn: '2026-10-15T18:00:00Z',
    });
  });
});

describe('store IA: generarAnalisisIA', () => {
  it('invoca la Edge Function analizar-gastos y guarda el resultado en estado', async () => {
    (supabase.functions.invoke as jest.Mock).mockResolvedValue({
      data: {
        mes: '2026-10',
        resumen: 'Gastaste $55.000 este mes.',
        alertas: [],
        recomendaciones: ['Define un tope semanal'],
        modelo: 'gpt-4o-mini',
        generadoEn: '2026-10-16T15:00:00Z',
      },
      error: null,
    });

    const ok = await useFinanzasStore.getState().generarAnalisisIA('2026-10');

    expect(ok).toBe(true);
    expect(supabase.functions.invoke).toHaveBeenCalledWith(
      'analizar-gastos',
      expect.objectContaining({
        body: expect.objectContaining({
          modo: 'resumen',
          mes: '2026-10',
        }),
      })
    );
    expect(useFinanzasStore.getState().insightIA?.resumen).toBe('Gastaste $55.000 este mes.');
    expect(useFinanzasStore.getState().errorIA).toBeNull();
  });

  it('muestra errorIA si no hay gastos en el mes y no llama a la Edge Function', async () => {
    useFinanzasStore.setState({ gastos: [] });

    const ok = await useFinanzasStore.getState().generarAnalisisIA('2026-10');

    expect(ok).toBe(false);
    expect(supabase.functions.invoke).not.toHaveBeenCalled();
    expect(useFinanzasStore.getState().errorIA).toContain('al menos un gasto');
  });

  it('guarda errorIA si la Edge Function falla', async () => {
    (supabase.functions.invoke as jest.Mock).mockResolvedValue({
      data: null,
      error: { message: 'Falta OPENAI_API_KEY' },
    });

    const ok = await useFinanzasStore.getState().generarAnalisisIA('2026-10');

    expect(ok).toBe(false);
    expect(useFinanzasStore.getState().errorIA).toBe('Falta OPENAI_API_KEY');
    expect(useFinanzasStore.getState().analizandoIA).toBe(false);
  });
});

describe('store IA: preguntarIA', () => {
  it('envía una pregunta libre y almacena ultimaConsultaIA', async () => {
    (supabase.functions.invoke as jest.Mock).mockResolvedValue({
      data: {
        respuesta: 'Tu mayor gasto fue Mercado ($55.000).',
        modelo: 'gpt-4o-mini',
        respondidoEn: '2026-10-16T16:00:00Z',
      },
      error: null,
    });

    const ok = await useFinanzasStore.getState().preguntarIA('2026-10', '¿En qué gasté más?');

    expect(ok).toBe(true);
    expect(supabase.functions.invoke).toHaveBeenCalledWith(
      'analizar-gastos',
      expect.objectContaining({
        body: expect.objectContaining({
          modo: 'pregunta',
          mes: '2026-10',
          pregunta: '¿En qué gasté más?',
        }),
      })
    );
    expect(useFinanzasStore.getState().ultimaConsultaIA).toEqual({
      pregunta: '¿En qué gasté más?',
      respuesta: 'Tu mayor gasto fue Mercado ($55.000).',
      modelo: 'gpt-4o-mini',
      respondidoEn: '2026-10-16T16:00:00Z',
    });
  });

  it('rechaza preguntas vacías sin invocar la Edge Function', async () => {
    const ok = await useFinanzasStore.getState().preguntarIA('2026-10', '   ');
    expect(ok).toBe(false);
    expect(supabase.functions.invoke).not.toHaveBeenCalled();
    expect(useFinanzasStore.getState().errorIA).toBe('Escribe una pregunta sobre tus gastos.');
  });
});
