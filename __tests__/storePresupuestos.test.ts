jest.mock('../src/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
      onAuthStateChange: jest.fn(),
      signOut: jest.fn().mockResolvedValue({ error: null }),
    },
    from: jest.fn(),
  },
}));

import { supabase } from '../src/lib/supabase';
import { useFinanzasStore } from '../src/store/useFinanzasStore';

function crearTabla(filas: Record<string, unknown>[]) {
  const resultado = { data: filas, error: null };
  const consulta: any = {
    then: (ok: any, fail: any) => Promise.resolve(resultado).then(ok, fail),
    order: () => consulta,
  };
  const eqUpdate = jest.fn().mockResolvedValue({ error: null });
  const eqDelete = jest.fn().mockResolvedValue({ error: null });
  return {
    select: jest.fn(() => consulta),
    insert: jest.fn().mockResolvedValue({ error: null }),
    update: jest.fn(() => ({ eq: eqUpdate })),
    delete: jest.fn(() => ({ eq: eqDelete })),
    eqUpdate,
    eqDelete,
  };
}

let tablas: Record<string, ReturnType<typeof crearTabla>>;
const SESION: any = { user: { id: 'u1' } };

beforeEach(() => {
  tablas = {
    expenses: crearTabla([]),
    categories: crearTabla([{ id: 'c1', nombre: 'Alimentación', icono: null }]),
    budgets: crearTabla([
      { id: 'p1', categoria_id: 'c1', monto_limite: '200000', mes: '2026-10' },
    ]),
  };
  (supabase.from as jest.Mock).mockImplementation((nombre: string) => tablas[nombre]);
  useFinanzasStore.setState({
    session: SESION,
    gastos: [],
    categorias: [{ id: 'c1', nombre: 'Alimentación', icono: null }],
    presupuestos: [],
    cargando: false,
    error: null,
  });
});

describe('store: guardarPresupuesto y eliminarPresupuesto', () => {
  it('inserta un presupuesto nuevo y recarga datos', async () => {
    const ok = await useFinanzasStore.getState().guardarPresupuesto({
      categoriaId: 'c1',
      montoLimite: 250000,
      mes: '2026-10',
    });

    expect(ok).toBe(true);
    expect(tablas.budgets.insert).toHaveBeenCalledWith({
      user_id: 'u1',
      categoria_id: 'c1',
      monto_limite: 250000,
      mes: '2026-10',
    });
    expect(tablas.budgets.select).toHaveBeenCalled();
  });

  it('actualiza un presupuesto existente para la misma categoría y mes', async () => {
    useFinanzasStore.setState({
      presupuestos: [{ id: 'p1', categoriaId: 'c1', montoLimite: 200000, mes: '2026-10' }],
    });

    const ok = await useFinanzasStore.getState().guardarPresupuesto({
      categoriaId: 'c1',
      montoLimite: 300000,
      mes: '2026-10',
    });

    expect(ok).toBe(true);
    expect(tablas.budgets.update).toHaveBeenCalledWith({ monto_limite: 300000 });
    expect(tablas.budgets.eqUpdate).toHaveBeenCalledWith('id', 'p1');
    expect(tablas.budgets.insert).not.toHaveBeenCalled();
  });

  it('elimina un presupuesto por id y recarga datos', async () => {
    const ok = await useFinanzasStore.getState().eliminarPresupuesto('p1');

    expect(ok).toBe(true);
    expect(tablas.budgets.delete).toHaveBeenCalled();
    expect(tablas.budgets.eqDelete).toHaveBeenCalledWith('id', 'p1');
    expect(tablas.budgets.select).toHaveBeenCalled();
  });

  it('guarda error si el guardado falla y no recarga', async () => {
    tablas.budgets.insert.mockResolvedValue({ error: { message: 'error DB' } });

    const ok = await useFinanzasStore.getState().guardarPresupuesto({
      categoriaId: 'c1',
      montoLimite: 150000,
      mes: '2026-10',
    });

    expect(ok).toBe(false);
    expect(useFinanzasStore.getState().error).toBe('error DB');
    expect(tablas.budgets.select).not.toHaveBeenCalled();
  });
});
