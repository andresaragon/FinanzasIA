import type { Categoria, Gasto, Presupuesto } from '../types';
import { resumenMensual } from './resumen';

export type EstadoLimite = 'ok' | 'alerta' | 'excedido';

export type EstadoPresupuestoItem = {
  id: string;
  categoriaId: string;
  nombreCategoria: string;
  mes: string;
  montoLimite: number;
  gastado: number;
  disponible: number;
  porcentajeUsado: number;
  estado: EstadoLimite;
};

export type ResumenPresupuestosMes = {
  mes: string;
  totalLimite: number;
  totalGastado: number;
  totalDisponible: number;
  cantidadAlertas: number;
  cantidadExcedidos: number;
  items: EstadoPresupuestoItem[];
};

export type ResultadoValidacionPresupuesto =
  | { ok: true }
  | { ok: false; errores: { categoriaId?: string; montoLimite?: string } };

/**
 * Valida la entrada para crear o actualizar un presupuesto mensual.
 */
export function validarPresupuesto(entrada: {
  categoriaId: string | null;
  montoLimite: number | null;
}): ResultadoValidacionPresupuesto {
  const errores: { categoriaId?: string; montoLimite?: string } = {};

  if (!entrada.categoriaId || !entrada.categoriaId.trim()) {
    errores.categoriaId = 'Selecciona una categoría.';
  }

  if (
    entrada.montoLimite === null ||
    !Number.isFinite(entrada.montoLimite) ||
    entrada.montoLimite <= 0
  ) {
    errores.montoLimite = 'Ingresa un límite válido mayor a $0.';
  }

  if (errores.categoriaId || errores.montoLimite) {
    return { ok: false, errores };
  }

  return { ok: true };
}

/**
 * Calcula el avance, saldo disponible y alertas de todos los presupuestos del mes.
 */
export function estadoPresupuestosMes(
  gastos: Gasto[],
  categorias: Categoria[],
  presupuestos: Presupuesto[],
  mes: string
): ResumenPresupuestosMes {
  const resumenGastos = resumenMensual(gastos, categorias, mes);
  const gastadoPorCategoria = new Map<string, number>();
  for (const fila of resumenGastos.porCategoria) {
    if (fila.categoriaId) {
      gastadoPorCategoria.set(fila.categoriaId, fila.total);
    }
  }

  const nombrePorCategoria = new Map<string, string>();
  for (const cat of categorias) {
    nombrePorCategoria.set(cat.id, cat.nombre);
  }

  const presupuestosDelMes = presupuestos.filter((p) => p.mes === mes);

  let totalLimite = 0;
  let totalGastado = 0;
  let cantidadAlertas = 0;
  let cantidadExcedidos = 0;

  const items: EstadoPresupuestoItem[] = presupuestosDelMes.map((p) => {
    const gastado = gastadoPorCategoria.get(p.categoriaId) ?? 0;
    const disponible = p.montoLimite - gastado;
    const porcentajeUsado =
      p.montoLimite > 0 ? Math.round((gastado / p.montoLimite) * 1000) / 10 : 0;

    let estado: EstadoLimite = 'ok';
    if (porcentajeUsado >= 100) {
      estado = 'excedido';
      cantidadExcedidos += 1;
    } else if (porcentajeUsado >= 80) {
      estado = 'alerta';
      cantidadAlertas += 1;
    }

    totalLimite += p.montoLimite;
    totalGastado += gastado;

    return {
      id: p.id,
      categoriaId: p.categoriaId,
      nombreCategoria: nombrePorCategoria.get(p.categoriaId) ?? 'Categoría',
      mes: p.mes,
      montoLimite: p.montoLimite,
      gastado,
      disponible,
      porcentajeUsado,
      estado,
    };
  });

  // Ordenar por mayor porcentaje consumido primero para destacar alertas y excesos
  items.sort((a, b) => b.porcentajeUsado - a.porcentajeUsado);

  return {
    mes,
    totalLimite,
    totalGastado,
    totalDisponible: totalLimite - totalGastado,
    cantidadAlertas,
    cantidadExcedidos,
    items,
  };
}
