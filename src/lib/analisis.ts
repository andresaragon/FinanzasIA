import type { Categoria, Gasto, Presupuesto } from '../types';
import { formatearCOP } from './formato';
import { mesBogota, resumenMensual } from './resumen';

const NOMBRES_MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export type ComparativaCategoria = {
  categoriaId: string | null;
  nombre: string;
  totalActual: number;
  totalAnterior: number;
  diferencia: number;
  porcentajeCambio: number | null;
  porcentajeDelMes: number;
};

export type ComparativaMensual = {
  mesActual: string;
  mesAnterior: string;
  totalActual: number;
  totalAnterior: number;
  diferencia: number;
  porcentajeCambio: number | null;
  cantidadGastosActual: number;
  cantidadGastosAnterior: number;
  porCategoria: ComparativaCategoria[];
};

export type ContextoAnalisisIA = {
  mesActual: string;
  mesAnterior: string;
  totalActualCOP: number;
  totalAnteriorCOP: number;
  diferenciaCOP: number;
  porcentajeCambio: number | null;
  cantidadGastosActual: number;
  cantidadGastosAnterior: number;
  porCategoria: Array<{
    nombre: string;
    totalActualCOP: number;
    totalAnteriorCOP: number;
    diferenciaCOP: number;
    porcentajeCambio: number | null;
    porcentajeDelMes: number;
  }>;
  presupuestosMes: Array<{
    categoria: string;
    limiteCOP: number;
    gastadoCOP: number;
  }>;
  gastosRecientes: Array<{
    fecha: string;
    descripcion: string;
    categoria: string;
    montoCOP: number;
  }>;
};

/**
 * Devuelve el mes anterior en formato YYYY-MM.
 */
export function mesAnterior(mes: string): string {
  const [anioStr, mesStr] = mes.split('-');
  const anio = Number(anioStr);
  const numeroMes = Number(mesStr);

  if (!Number.isInteger(anio) || !Number.isInteger(numeroMes) || numeroMes < 1 || numeroMes > 12) {
    return mes;
  }

  if (numeroMes === 1) {
    return `${anio - 1}-12`;
  }

  return `${anio}-${String(numeroMes - 1).padStart(2, '0')}`;
}

/**
 * Devuelve el nombre legible en español para un mes YYYY-MM sin usar Intl.
 */
export function nombreMes(mes: string): string {
  const [anioStr, mesStr] = mes.split('-');
  const numeroMes = Number(mesStr);
  if (!Number.isInteger(numeroMes) || numeroMes < 1 || numeroMes > 12) {
    return mes;
  }
  return `${NOMBRES_MESES[numeroMes - 1]} ${anioStr}`;
}

/**
 * Formatea una fecha ISO a fecha/hora corta en America/Bogota (UTC-5) sin Intl.
 */
export function formatearFechaBogota(iso: string): string {
  const time = new Date(iso).getTime();
  if (!Number.isFinite(time)) return '';
  const d = new Date(time - 5 * 3600 * 1000);
  const anio = d.getUTCFullYear();
  const mes = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dia = String(d.getUTCDate()).padStart(2, '0');
  const hora = String(d.getUTCHours()).padStart(2, '0');
  const min = String(d.getUTCMinutes()).padStart(2, '0');
  return `${anio}-${mes}-${dia} ${hora}:${min}`;
}

function calcularPorcentajeCambio(actual: number, anterior: number): number | null {
  if (anterior <= 0) {
    return null;
  }
  const pct = ((actual - anterior) / anterior) * 100;
  return Math.round(pct * 10) / 10;
}

/**
 * Compara los gastos del mes actual contra el mes inmediatamente anterior
 * usando la zona horaria America/Bogota (UTC-5).
 */
export function compararMeses(
  gastos: Gasto[],
  categorias: Categoria[],
  mesActual: string
): ComparativaMensual {
  const mesPrev = mesAnterior(mesActual);
  const resActual = resumenMensual(gastos, categorias, mesActual);
  const resAnterior = resumenMensual(gastos, categorias, mesPrev);

  let cantidadGastosActual = 0;
  let cantidadGastosAnterior = 0;
  for (const gasto of gastos) {
    const mesGasto = mesBogota(gasto.creadoEn);
    if (mesGasto === mesActual) cantidadGastosActual += 1;
    else if (mesGasto === mesPrev) cantidadGastosAnterior += 1;
  }

  const mapa = new Map<
    string | null,
    { nombre: string; totalActual: number; totalAnterior: number }
  >();

  for (const fila of resActual.porCategoria) {
    mapa.set(fila.categoriaId, {
      nombre: fila.nombre,
      totalActual: fila.total,
      totalAnterior: 0,
    });
  }

  for (const fila of resAnterior.porCategoria) {
    const existente = mapa.get(fila.categoriaId);
    if (existente) {
      existente.totalAnterior = fila.total;
    } else {
      mapa.set(fila.categoriaId, {
        nombre: fila.nombre,
        totalActual: 0,
        totalAnterior: fila.total,
      });
    }
  }

  const porCategoria: ComparativaCategoria[] = [];
  for (const [categoriaId, datos] of mapa.entries()) {
    const diferencia = datos.totalActual - datos.totalAnterior;
    const porcentajeDelMes =
      resActual.total > 0
        ? Math.round((datos.totalActual / resActual.total) * 1000) / 10
        : 0;

    porCategoria.push({
      categoriaId,
      nombre: datos.nombre,
      totalActual: datos.totalActual,
      totalAnterior: datos.totalAnterior,
      diferencia,
      porcentajeCambio: calcularPorcentajeCambio(datos.totalActual, datos.totalAnterior),
      porcentajeDelMes,
    });
  }

  porCategoria.sort((a, b) => {
    if (b.totalActual !== a.totalActual) return b.totalActual - a.totalActual;
    return b.totalAnterior - a.totalAnterior;
  });

  const diferencia = resActual.total - resAnterior.total;

  return {
    mesActual,
    mesAnterior: mesPrev,
    totalActual: resActual.total,
    totalAnterior: resAnterior.total,
    diferencia,
    porcentajeCambio: calcularPorcentajeCambio(resActual.total, resAnterior.total),
    cantidadGastosActual,
    cantidadGastosAnterior,
    porCategoria,
  };
}

/**
 * Formatea una variación mensual en texto legible en español.
 */
export function formatearVariacion(
  diferencia: number,
  porcentajeCambio: number | null,
  totalAnterior: number
): string {
  if (diferencia === 0) {
    return 'Sin cambios frente al mes anterior';
  }
  if (totalAnterior <= 0) {
    return `Nuevo gasto este mes (${formatearCOP(diferencia)})`;
  }
  const signo = diferencia > 0 ? '+' : '';
  const pctTexto =
    porcentajeCambio !== null ? `${signo}${porcentajeCambio}%` : '';
  const montoTexto = diferencia > 0 ? `+${formatearCOP(diferencia)}` : formatearCOP(diferencia);
  return pctTexto ? `${pctTexto} (${montoTexto})` : montoTexto;
}

/**
 * Construye un resumen compacto y seguro para enviar a la Edge Function de IA.
 */
export function construirContextoAnalisisIA(
  gastos: Gasto[],
  categorias: Categoria[],
  presupuestos: Presupuesto[],
  mesActual: string,
  limiteGastosRecientes = 25
): ContextoAnalisisIA {
  const comparativa = compararMeses(gastos, categorias, mesActual);
  const mapaCategorias = new Map<string, string>();
  for (const cat of categorias) {
    mapaCategorias.set(cat.id, cat.nombre);
  }

  const gastadoPorCategoria = new Map<string | null, number>();
  for (const fila of comparativa.porCategoria) {
    gastadoPorCategoria.set(fila.categoriaId, fila.totalActual);
  }

  const presupuestosMes = presupuestos
    .filter((p) => p.mes === mesActual)
    .map((p) => ({
      categoria: mapaCategorias.get(p.categoriaId) ?? 'Sin categoría',
      limiteCOP: p.montoLimite,
      gastadoCOP: gastadoPorCategoria.get(p.categoriaId) ?? 0,
    }));

  const gastosRecientes = gastos
    .filter((g) => mesBogota(g.creadoEn) === mesActual)
    .slice(0, limiteGastosRecientes)
    .map((g) => ({
      fecha: formatearFechaBogota(g.creadoEn).slice(0, 10),
      descripcion: g.descripcion,
      categoria: (g.categoriaId && mapaCategorias.get(g.categoriaId)) || 'Sin categoría',
      montoCOP: g.monto,
    }));

  return {
    mesActual: comparativa.mesActual,
    mesAnterior: comparativa.mesAnterior,
    totalActualCOP: comparativa.totalActual,
    totalAnteriorCOP: comparativa.totalAnterior,
    diferenciaCOP: comparativa.diferencia,
    porcentajeCambio: comparativa.porcentajeCambio,
    cantidadGastosActual: comparativa.cantidadGastosActual,
    cantidadGastosAnterior: comparativa.cantidadGastosAnterior,
    porCategoria: comparativa.porCategoria.map((c) => ({
      nombre: c.nombre,
      totalActualCOP: c.totalActual,
      totalAnteriorCOP: c.totalAnterior,
      diferenciaCOP: c.diferencia,
      porcentajeCambio: c.porcentajeCambio,
      porcentajeDelMes: c.porcentajeDelMes,
    })),
    presupuestosMes,
    gastosRecientes,
  };
}
