import { estadoPresupuestosMes, validarPresupuesto } from '../src/lib/presupuestos';
import type { Categoria, Gasto, Presupuesto } from '../src/types';

const CATEGORIAS: Categoria[] = [
  { id: 'c1', nombre: 'Alimentación', icono: 'utensils' },
  { id: 'c2', nombre: 'Transporte', icono: 'car' },
  { id: 'c3', nombre: 'Entretenimiento', icono: 'film' },
];

const GASTOS: Gasto[] = [
  {
    id: 'g1',
    userId: 'u1',
    monto: 220000,
    descripcion: 'Mercado',
    categoriaId: 'c1',
    origen: 'texto',
    creadoEn: '2026-10-10T15:00:00Z',
  },
  {
    id: 'g2',
    userId: 'u1',
    monto: 85000,
    descripcion: 'Gasolina',
    categoriaId: 'c2',
    origen: 'texto',
    creadoEn: '2026-10-12T15:00:00Z',
  },
  {
    id: 'g3',
    userId: 'u1',
    monto: 30000,
    descripcion: 'Cine',
    categoriaId: 'c3',
    origen: 'texto',
    creadoEn: '2026-10-15T15:00:00Z',
  },
  {
    id: 'g4',
    userId: 'u1',
    monto: 500000,
    descripcion: 'Gasto de septiembre (no cuenta)',
    categoriaId: 'c1',
    origen: 'texto',
    creadoEn: '2026-09-25T15:00:00Z',
  },
];

const PRESUPUESTOS: Presupuesto[] = [
  { id: 'p1', categoriaId: 'c1', montoLimite: 200000, mes: '2026-10' }, // 110% excedido
  { id: 'p2', categoriaId: 'c2', montoLimite: 100000, mes: '2026-10' }, // 85% alerta
  { id: 'p3', categoriaId: 'c3', montoLimite: 100000, mes: '2026-10' }, // 30% ok
  { id: 'p4', categoriaId: 'c1', montoLimite: 150000, mes: '2026-09' }, // otro mes
];

describe('presupuestos: validarPresupuesto', () => {
  it('acepta categoría y límite válido', () => {
    expect(validarPresupuesto({ categoriaId: 'c1', montoLimite: 250000 })).toEqual({ ok: true });
  });

  it('reporta errores específicos cuando faltan datos o límite <= 0', () => {
    expect(validarPresupuesto({ categoriaId: null, montoLimite: 0 })).toEqual({
      ok: false,
      errores: {
        categoriaId: 'Selecciona una categoría.',
        montoLimite: 'Ingresa un límite válido mayor a $0.',
      },
    });
  });
});

describe('presupuestos: estadoPresupuestosMes', () => {
  it('calcula totales, estados (ok/alerta/excedido) y ordena por porcentaje usado', () => {
    const res = estadoPresupuestosMes(GASTOS, CATEGORIAS, PRESUPUESTOS, '2026-10');

    expect(res.mes).toBe('2026-10');
    expect(res.totalLimite).toBe(400000);
    expect(res.totalGastado).toBe(335000);
    expect(res.totalDisponible).toBe(65000);
    expect(res.cantidadExcedidos).toBe(1);
    expect(res.cantidadAlertas).toBe(1);

    expect(res.items.map((i) => ({ id: i.id, estado: i.estado, pct: i.porcentajeUsado }))).toEqual([
      { id: 'p1', estado: 'excedido', pct: 110 },
      { id: 'p2', estado: 'alerta', pct: 85 },
      { id: 'p3', estado: 'ok', pct: 30 },
    ]);
    expect(res.items[0].disponible).toBe(-20000);
  });

  it('devuelve resumen vacío cuando no hay presupuestos en el mes', () => {
    const res = estadoPresupuestosMes(GASTOS, CATEGORIAS, PRESUPUESTOS, '2026-12');
    expect(res.totalLimite).toBe(0);
    expect(res.totalGastado).toBe(0);
    expect(res.items).toEqual([]);
  });
});
