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
    categories: crearTabla([]),
    budgets: crearTabla([]),
  };
  (supabase.from as jest.Mock).mockImplementation((nombre: string) => tablas[nombre]);
  useFinanzasStore.setState({
    session: SESION,
    gastos: [],
    categorias: [],
    presupuestos: [],
    cargando: false,
    error: null,
  });
});

describe('store: actualizarGasto y eliminarGasto', () => {
  it('actualiza un gasto por id y recarga datos', async () => {
    const ok = await useFinanzasStore.getState().actualizarGasto('g1', {
      monto: 18000,
      descripcion: 'Almuerzo ejecutivo',
      categoriaId: 'c1',
    });

    expect(ok).toBe(true);
    expect(tablas.expenses.update).toHaveBeenCalledWith({
      monto: 18000,
      descripcion: 'Almuerzo ejecutivo',
      categoria_id: 'c1',
    });
    expect(tablas.expenses.eqUpdate).toHaveBeenCalledWith('id', 'g1');
    expect(tablas.expenses.select).toHaveBeenCalled();
    expect(useFinanzasStore.getState().error).toBeNull();
  });

  it('guarda error si actualizarGasto falla y no recarga', async () => {
    tablas.expenses.eqUpdate.mockResolvedValue({ error: { message: 'sin permisos' } });

    const ok = await useFinanzasStore.getState().actualizarGasto('g1', {
      monto: 18000,
      descripcion: 'Almuerzo',
      categoriaId: null,
    });

    expect(ok).toBe(false);
    expect(useFinanzasStore.getState().error).toBe('sin permisos');
    expect(tablas.expenses.select).not.toHaveBeenCalled();
  });

  it('elimina un gasto por id y recarga datos', async () => {
    const ok = await useFinanzasStore.getState().eliminarGasto('g1');

    expect(ok).toBe(true);
    expect(tablas.expenses.delete).toHaveBeenCalled();
    expect(tablas.expenses.eqDelete).toHaveBeenCalledWith('id', 'g1');
    expect(tablas.expenses.select).toHaveBeenCalled();
  });

  it('sin sesión devuelve false y no llama a Supabase', async () => {
    useFinanzasStore.setState({ session: null });

    expect(
      await useFinanzasStore.getState().actualizarGasto('g1', {
        monto: 1000,
        descripcion: 'Café',
        categoriaId: null,
      })
    ).toBe(false);
    expect(await useFinanzasStore.getState().eliminarGasto('g1')).toBe(false);
    expect(tablas.expenses.update).not.toHaveBeenCalled();
    expect(tablas.expenses.delete).not.toHaveBeenCalled();
  });
});
