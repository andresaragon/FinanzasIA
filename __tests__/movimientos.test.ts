import {
  filtrarGastos,
  mesesDisponibles,
  resumenFiltrado,
  SIN_CATEGORIA_FILTRO,
} from '../src/lib/movimientos';
import type { Categoria, Gasto } from '../src/types';

const CATEGORIAS: Categoria[] = [
  { id: 'c1', nombre: 'Alimentación', icono: 'utensils' },
  { id: 'c2', nombre: 'Transporte', icono: 'car' },
];

const GASTOS: Gasto[] = [
  {
    id: 'g1',
    userId: 'u1',
    monto: 25000,
    descripcion: 'Almuerzo',
    categoriaId: 'c1',
    origen: 'texto',
    creadoEn: '2026-10-15T18:00:00Z',
  },
  {
    id: 'g2',
    userId: 'u1',
    monto: 15000,
    descripcion: 'Taxi',
    categoriaId: 'c2',
    origen: 'texto',
    creadoEn: '2026-10-01T02:00:00Z', // 2026-09-30 21:00 en Bogotá (UTC-5)
  },
  {
    id: 'g3',
    userId: 'u1',
    monto: 10000,
    descripcion: 'Propina',
    categoriaId: null,
    origen: 'texto',
    creadoEn: '2026-10-12T15:00:00Z',
  },
  {
    id: 'g4',
    userId: 'u1',
    monto: 8000,
    descripcion: 'Categoría huérfana',
    categoriaId: 'c-inexistente',
    origen: 'texto',
    creadoEn: '2026-08-20T15:00:00Z',
  },
];

describe('movimientos: mesesDisponibles', () => {
  it('extrae meses únicos en UTC-5 ordenados descendentemente', () => {
    expect(mesesDisponibles(GASTOS)).toEqual(['2026-10', '2026-09', '2026-08']);
  });
});

describe('movimientos: filtrarGastos', () => {
  it('devuelve todos sin filtros y no muta el arreglo original', () => {
    const copia = [...GASTOS];
    const resultado = filtrarGastos(GASTOS, {});
    expect(resultado).toHaveLength(4);
    expect(GASTOS).toEqual(copia);
  });

  it('filtra por mes respetando America/Bogota (UTC-5)', () => {
    const oct = filtrarGastos(GASTOS, { mes: '2026-10' });
    expect(oct.map((g) => g.id)).toEqual(['g1', 'g3']);

    const sep = filtrarGastos(GASTOS, { mes: '2026-09' });
    expect(sep.map((g) => g.id)).toEqual(['g2']);
  });

  it('filtra por categoría específica y por Sin categoría', () => {
    expect(filtrarGastos(GASTOS, { categoriaId: 'c1' }).map((g) => g.id)).toEqual(['g1']);

    expect(
      filtrarGastos(GASTOS, { categoriaId: SIN_CATEGORIA_FILTRO }, CATEGORIAS).map((g) => g.id)
    ).toEqual(['g3', 'g4']);
  });

  it('combina filtro de mes y categoría', () => {
    const res = filtrarGastos(
      GASTOS,
      { mes: '2026-10', categoriaId: SIN_CATEGORIA_FILTRO },
      CATEGORIAS
    );
    expect(res.map((g) => g.id)).toEqual(['g3']);
  });
});

describe('movimientos: resumenFiltrado', () => {
  it('calcula cantidad y suma total de los gastos filtrados', () => {
    expect(resumenFiltrado(GASTOS)).toEqual({ cantidad: 4, total: 58000 });
    expect(resumenFiltrado([])).toEqual({ cantidad: 0, total: 0 });
  });
});
