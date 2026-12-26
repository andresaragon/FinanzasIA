import type { Categoria, Gasto } from '../types';
import { mesBogota } from './resumen';

export const SIN_CATEGORIA_FILTRO = '__sin_categoria__';

export type FiltrosMovimientos = {
  mes?: string | null;
  categoriaId?: string | null;
};

/**
 * Devuelve los meses únicos (YYYY-MM en America/Bogota) presentes en los gastos,
 * ordenados del más reciente al más antiguo.
 */
export function mesesDisponibles(gastos: Gasto[]): string[] {
  const conjunto = new Set<string>();
  for (const gasto of gastos) {
    conjunto.add(mesBogota(gasto.creadoEn));
  }
  return Array.from(conjunto).sort((a, b) => b.localeCompare(a));
}

/**
 * Filtra gastos por mes (UTC-5) y/o categoría sin mutar el arreglo original.
 */
export function filtrarGastos(
  gastos: Gasto[],
  filtros: FiltrosMovimientos,
  categorias: Categoria[] = []
): Gasto[] {
  const { mes = null, categoriaId = null } = filtros;
  const idsValidos =
    categoriaId === SIN_CATEGORIA_FILTRO
      ? new Set(categorias.map((c) => c.id))
      : null;

  return gastos.filter((gasto) => {
    if (mes && mesBogota(gasto.creadoEn) !== mes) {
      return false;
    }

    if (categoriaId === SIN_CATEGORIA_FILTRO) {
      return gasto.categoriaId === null || !idsValidos!.has(gasto.categoriaId);
    }

    if (categoriaId) {
      return gasto.categoriaId === categoriaId;
    }

    return true;
  });
}

/**
 * Calcula cantidad y monto total de una lista de gastos filtrados.
 */
export function resumenFiltrado(gastos: Gasto[]): { cantidad: number; total: number } {
  let total = 0;
  for (const gasto of gastos) {
    total += gasto.monto;
  }
  return { cantidad: gastos.length, total };
}
