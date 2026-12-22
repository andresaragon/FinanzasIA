import {
  compararMeses,
  construirContextoAnalisisIA,
  formatearFechaBogota,
  formatearVariacion,
  mesAnterior,
  nombreMes,
} from '../src/lib/analisis';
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
    monto: 60000,
    descripcion: 'Mercado semanal',
    categoriaId: 'c1',
    origen: 'texto',
    creadoEn: '2026-10-10T15:00:00Z',
  },
  {
    id: 'g2',
    userId: 'u1',
    monto: 40000,
    descripcion: 'Uber aeropuerto',
    categoriaId: 'c2',
    origen: 'texto',
    creadoEn: '2026-10-05T12:00:00Z',
  },
  {
    id: 'g3',
    userId: 'u1',
    monto: 50000,
    descripcion: 'Almuerzos septiembre',
    categoriaId: 'c1',
    origen: 'texto',
    creadoEn: '2026-09-20T18:00:00Z',
  },
  {
    id: 'g4',
    userId: 'u1',
    monto: 30000,
    descripcion: 'Cine septiembre',
    categoriaId: 'c3',
    origen: 'texto',
    creadoEn: '2026-10-01T02:00:00Z', // 21:00 del 30 sep en Bogotá (UTC-5)
  },
];

describe('analisis: utilidades de fecha y formato', () => {
  it('mesAnterior maneja cambio de año', () => {
    expect(mesAnterior('2026-10')).toBe('2026-09');
    expect(mesAnterior('2026-01')).toBe('2025-12');
  });

  it('nombreMes formatea sin Intl en español', () => {
    expect(nombreMes('2026-01')).toBe('Enero 2026');
    expect(nombreMes('2026-12')).toBe('Diciembre 2026');
  });

  it('formatearFechaBogota convierte correctamente a UTC-5', () => {
    expect(formatearFechaBogota('2026-10-01T02:30:00Z')).toBe('2026-09-30 21:30');
  });

  it('formatearVariacion cubre aumento, disminución, sin cambios y nuevo', () => {
    expect(formatearVariacion(20000, 25, 80000)).toBe('+25% (+$20.000)');
    expect(formatearVariacion(-10000, -20, 50000)).toBe('-20% (-$10.000)');
    expect(formatearVariacion(0, 0, 50000)).toBe('Sin cambios frente al mes anterior');
    expect(formatearVariacion(40000, null, 0)).toBe('Nuevo gasto este mes ($40.000)');
  });
});

describe('analisis: compararMeses', () => {
  it('calcula totales, variación y respeta UTC-5 para límites de mes', () => {
    const res = compararMeses(GASTOS, CATEGORIAS, '2026-10');

    expect(res.mesActual).toBe('2026-10');
    expect(res.mesAnterior).toBe('2026-09');
    expect(res.totalActual).toBe(100000);
    expect(res.totalAnterior).toBe(80000);
    expect(res.diferencia).toBe(20000);
    expect(res.porcentajeCambio).toBe(25);
    expect(res.cantidadGastosActual).toBe(2);
    expect(res.cantidadGastosAnterior).toBe(2);

    expect(res.porCategoria).toEqual([
      {
        categoriaId: 'c1',
        nombre: 'Alimentación',
        totalActual: 60000,
        totalAnterior: 50000,
        diferencia: 10000,
        porcentajeCambio: 20,
        porcentajeDelMes: 60,
      },
      {
        categoriaId: 'c2',
        nombre: 'Transporte',
        totalActual: 40000,
        totalAnterior: 0,
        diferencia: 40000,
        porcentajeCambio: null,
        porcentajeDelMes: 40,
      },
      {
        categoriaId: 'c3',
        nombre: 'Entretenimiento',
        totalActual: 0,
        totalAnterior: 30000,
        diferencia: -30000,
        porcentajeCambio: -100,
        porcentajeDelMes: 0,
      },
    ]);
  });

  it('devuelve porcentajeCambio null cuando no hay gastos el mes anterior', () => {
    const res = compararMeses(GASTOS.slice(0, 2), CATEGORIAS, '2026-10');
    expect(res.totalAnterior).toBe(0);
    expect(res.porcentajeCambio).toBeNull();
  });
});

describe('analisis: construirContextoAnalisisIA', () => {
  it('incluye comparativa, presupuestos del mes y gastos recientes limitados', () => {
    const presupuestos: Presupuesto[] = [
      { id: 'p1', categoriaId: 'c1', montoLimite: 200000, mes: '2026-10' },
      { id: 'p2', categoriaId: 'c2', montoLimite: 100000, mes: '2026-09' },
    ];

    const ctx = construirContextoAnalisisIA(GASTOS, CATEGORIAS, presupuestos, '2026-10', 1);

    expect(ctx.totalActualCOP).toBe(100000);
    expect(ctx.presupuestosMes).toEqual([
      { categoria: 'Alimentación', limiteCOP: 200000, gastadoCOP: 60000 },
    ]);
    expect(ctx.gastosRecientes).toHaveLength(1);
    expect(ctx.gastosRecientes[0]).toEqual({
      fecha: '2026-10-10',
      descripcion: 'Mercado semanal',
      categoria: 'Alimentación',
      montoCOP: 60000,
    });
  });
});
