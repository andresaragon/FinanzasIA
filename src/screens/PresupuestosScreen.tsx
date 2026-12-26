import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { formatearCOP } from '../lib/formato';
import {
  estadoPresupuestosMes,
  type EstadoLimite,
  type EstadoPresupuestoItem,
  validarPresupuesto,
} from '../lib/presupuestos';
import { mesBogota } from '../lib/resumen';
import { parsearMonto } from '../lib/validacion';
import { useFinanzasStore } from '../store/useFinanzasStore';

const ETIQUETA_ESTADO: Record<EstadoLimite, string> = {
  ok: 'En rango',
  alerta: 'Cerca del límite',
  excedido: 'Excedido',
};

export default function PresupuestosScreen() {
  const gastos = useFinanzasStore((s) => s.gastos);
  const categorias = useFinanzasStore((s) => s.categorias);
  const presupuestos = useFinanzasStore((s) => s.presupuestos);
  const errorStore = useFinanzasStore((s) => s.error);
  const guardarPresupuesto = useFinanzasStore((s) => s.guardarPresupuesto);
  const eliminarPresupuesto = useFinanzasStore((s) => s.eliminarPresupuesto);
  const limpiarError = useFinanzasStore((s) => s.limpiarError);

  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [limiteTexto, setLimiteTexto] = useState('');
  const [errores, setErrores] = useState<{ categoriaId?: string; montoLimite?: string }>({});
  const [guardando, setGuardando] = useState(false);
  const [eliminandoId, setEliminandoId] = useState<string | null>(null);

  const mesActual = mesBogota(new Date().toISOString());
  const resumen = estadoPresupuestosMes(gastos, categorias, presupuestos, mesActual);

  const editandoExistente =
    categoriaId !== null &&
    resumen.items.some((item) => item.categoriaId === categoriaId);

  const handleGuardar = async () => {
    if (guardando) return;
    limpiarError();

    const montoNumerico = parsearMonto(limiteTexto);
    const validacion = validarPresupuesto({ categoriaId, montoLimite: montoNumerico });
    if (!validacion.ok) {
      setErrores(validacion.errores);
      return;
    }

    setErrores({});
    setGuardando(true);
    try {
      const ok = await guardarPresupuesto({
        categoriaId: categoriaId!,
        montoLimite: montoNumerico!,
        mes: mesActual,
      });

      if (ok) {
        setCategoriaId(null);
        setLimiteTexto('');
      }
    } finally {
      setGuardando(false);
    }
  };

  const handleEditar = (item: EstadoPresupuestoItem) => {
    limpiarError();
    setErrores({});
    setCategoriaId(item.categoriaId);
    setLimiteTexto(String(Math.round(item.montoLimite)));
  };

  const handleEliminar = async (item: EstadoPresupuestoItem) => {
    if (eliminandoId) return;
    limpiarError();
    setEliminandoId(item.id);
    try {
      const ok = await eliminarPresupuesto(item.id);
      if (ok && categoriaId === item.categoriaId) {
        setCategoriaId(null);
        setLimiteTexto('');
        setErrores({});
      }
    } finally {
      setEliminandoId(null);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.titulo}>Presupuestos</Text>
      <Text style={styles.subtitulo}>{`Mes actual: ${mesActual}`}</Text>

      {/* Tarjeta resumen mensual */}
      <View style={styles.tarjeta}>
        <View style={styles.resumenGrid}>
          <View style={styles.metricaCol}>
            <Text style={styles.metricaLabel}>Presupuestado</Text>
            <Text testID="presupuestos-total-limite" style={styles.metricaValor}>
              {formatearCOP(resumen.totalLimite)}
            </Text>
          </View>
          <View style={styles.metricaCol}>
            <Text style={styles.metricaLabel}>Gastado</Text>
            <Text testID="presupuestos-total-gastado" style={styles.metricaSecundaria}>
              {formatearCOP(resumen.totalGastado)}
            </Text>
          </View>
        </View>
        <Text
          testID="presupuestos-total-disponible"
          style={[
            styles.disponibleResumen,
            resumen.totalDisponible < 0 && styles.textoExcedido,
          ]}
        >
          {resumen.totalDisponible >= 0
            ? `Disponible: ${formatearCOP(resumen.totalDisponible)}`
            : `Excedido por: ${formatearCOP(Math.abs(resumen.totalDisponible))}`}
        </Text>
      </View>

      {/* Formulario crear / actualizar presupuesto */}
      <View style={styles.tarjeta}>
        <Text style={styles.seccionTitulo}>
          {editandoExistente ? 'Actualizar presupuesto' : 'Nuevo presupuesto mensual'}
        </Text>

        <Text style={styles.label}>Categoría</Text>
        <View style={styles.categoriasContenedor}>
          {categorias.map((cat) => {
            const seleccionada = categoriaId === cat.id;
            return (
              <Pressable
                key={cat.id}
                testID={`presupuesto-cat-${cat.id}`}
                accessibilityState={{ selected: seleccionada }}
                aria-selected={seleccionada}
                onPress={() => {
                  setCategoriaId(seleccionada ? null : cat.id);
                  if (errores.categoriaId) {
                    setErrores((prev) => ({ ...prev, categoriaId: undefined }));
                  }
                }}
                style={[
                  styles.categoriaChip,
                  seleccionada && styles.categoriaChipSeleccionada,
                ]}
              >
                <Text
                  style={[
                    styles.categoriaTexto,
                    seleccionada && styles.categoriaTextoSeleccionado,
                  ]}
                >
                  {cat.nombre}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {errores.categoriaId ? (
          <Text testID="error-categoria" style={styles.errorTexto}>
            {errores.categoriaId}
          </Text>
        ) : null}

        <Text style={styles.label}>Límite mensual (COP)</Text>
        <TextInput
          testID="input-limite"
          style={styles.input}
          value={limiteTexto}
          onChangeText={(texto) => {
            setLimiteTexto(texto);
            if (errores.montoLimite) {
              setErrores((prev) => ({ ...prev, montoLimite: undefined }));
            }
          }}
          placeholder="Ej: 400.000"
          keyboardType="numeric"
        />
        {errores.montoLimite ? (
          <Text testID="error-limite" style={styles.errorTexto}>
            {errores.montoLimite}
          </Text>
        ) : null}

        {errorStore ? (
          <Text testID="error-presupuesto" style={styles.errorGuardado}>
            {errorStore}
          </Text>
        ) : null}

        <Pressable
          testID="btn-guardar-presupuesto"
          onPress={handleGuardar}
          disabled={guardando}
          style={[styles.btnPrimario, guardando && styles.btnDeshabilitado]}
        >
          <Text style={styles.btnPrimarioTexto}>
            {editandoExistente ? 'Actualizar presupuesto' : 'Guardar presupuesto'}
          </Text>
        </Pressable>
      </View>

      {/* Lista de presupuestos del mes */}
      <Text style={styles.seccionTituloLista}>Seguimiento por categoría</Text>
      {resumen.items.length === 0 ? (
        <Text style={styles.hint}>Sin presupuestos definidos para este mes.</Text>
      ) : (
        resumen.items.map((item) => {
          const anchoBarra = Math.max(0, Math.min(100, item.porcentajeUsado));
          return (
            <View key={item.id} testID={`presupuesto-item-${item.id}`} style={styles.tarjeta}>
              <View style={styles.itemHeader}>
                <Text style={styles.itemNombre}>{item.nombreCategoria}</Text>
                <View
                  style={[
                    styles.badge,
                    item.estado === 'alerta' && styles.badgeAlerta,
                    item.estado === 'excedido' && styles.badgeExcedido,
                  ]}
                >
                  <Text
                    testID={`estado-presupuesto-${item.id}`}
                    style={[
                      styles.badgeTexto,
                      item.estado === 'alerta' && styles.badgeTextoAlerta,
                      item.estado === 'excedido' && styles.badgeTextoExcedido,
                    ]}
                  >
                    {ETIQUETA_ESTADO[item.estado]}
                  </Text>
                </View>
              </View>

              <Text style={styles.itemCifras}>
                {`${formatearCOP(item.gastado)} de ${formatearCOP(item.montoLimite)} (${item.porcentajeUsado}%)`}
              </Text>

              <View style={styles.barraFondo}>
                <View
                  style={[
                    styles.barraRelleno,
                    { width: `${anchoBarra}%` },
                    item.estado === 'alerta' && styles.barraAlerta,
                    item.estado === 'excedido' && styles.barraExcedida,
                  ]}
                />
              </View>

              <Text
                style={[
                  styles.itemSaldo,
                  item.disponible < 0 && styles.textoExcedido,
                ]}
              >
                {item.disponible >= 0
                  ? `Te quedan ${formatearCOP(item.disponible)}`
                  : `Te pasaste por ${formatearCOP(Math.abs(item.disponible))}`}
              </Text>

              <View style={styles.accionesFila}>
                <Pressable
                  testID={`btn-editar-${item.id}`}
                  onPress={() => handleEditar(item)}
                  style={styles.btnAccion}
                >
                  <Text style={styles.btnAccionTexto}>Editar</Text>
                </Pressable>
                <Pressable
                  testID={`btn-eliminar-${item.id}`}
                  onPress={() => handleEliminar(item)}
                  disabled={eliminandoId !== null}
                  style={[
                    styles.btnAccion,
                    styles.btnEliminar,
                    eliminandoId !== null && styles.btnDeshabilitado,
                  ]}
                >
                  <Text style={styles.btnEliminarTexto}>
                    {eliminandoId === item.id ? 'Eliminando…' : 'Eliminar'}
                  </Text>
                </Pressable>
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f7f8fa' },
  content: { padding: 20, paddingBottom: 36 },
  titulo: { fontSize: 24, fontWeight: '700', color: '#111' },
  subtitulo: { fontSize: 13, color: '#666', marginTop: 2, marginBottom: 16 },
  tarjeta: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#e5e7eb',
  },
  resumenGrid: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  metricaCol: { flex: 1 },
  metricaLabel: { fontSize: 12, color: '#666', marginBottom: 4 },
  metricaValor: { fontSize: 22, fontWeight: '700', color: '#111' },
  metricaSecundaria: { fontSize: 20, fontWeight: '600', color: '#444' },
  disponibleResumen: { marginTop: 10, fontSize: 14, fontWeight: '600', color: '#047857' },
  textoExcedido: { color: '#b91c1c' },
  seccionTitulo: { fontSize: 16, fontWeight: '700', color: '#111', marginBottom: 8 },
  seccionTituloLista: { fontSize: 16, fontWeight: '700', color: '#111', marginBottom: 10, marginTop: 4 },
  label: { fontSize: 13, fontWeight: '600', color: '#555', marginTop: 10, marginBottom: 6 },
  categoriasContenedor: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoriaChip: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#f5f5f5',
  },
  categoriaChipSeleccionada: { backgroundColor: '#2e7d32', borderColor: '#2e7d32' },
  categoriaTexto: { fontSize: 13, color: '#333' },
  categoriaTextoSeleccionado: { color: '#fff', fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    backgroundColor: '#fafafa',
  },
  errorTexto: { color: '#d32f2f', fontSize: 12, marginTop: 4 },
  errorGuardado: {
    color: '#d32f2f',
    fontSize: 13,
    marginTop: 8,
    backgroundColor: '#ffebee',
    padding: 8,
    borderRadius: 6,
  },
  btnPrimario: {
    backgroundColor: '#1976d2',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 14,
  },
  btnDeshabilitado: { opacity: 0.6 },
  btnPrimarioTexto: { color: '#fff', fontSize: 15, fontWeight: '600' },
  hint: { color: '#666', fontSize: 14, marginTop: 4 },
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  itemNombre: { fontSize: 16, fontWeight: '700', color: '#111' },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#ecfdf5',
  },
  badgeAlerta: { backgroundColor: '#fff7ed' },
  badgeExcedido: { backgroundColor: '#fef2f2' },
  badgeTexto: { fontSize: 12, fontWeight: '600', color: '#047857' },
  badgeTextoAlerta: { color: '#c2410c' },
  badgeTextoExcedido: { color: '#b91c1c' },
  itemCifras: { fontSize: 14, color: '#333', marginBottom: 8 },
  barraFondo: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#eef2f6',
    overflow: 'hidden',
  },
  barraRelleno: { height: 8, borderRadius: 4, backgroundColor: '#1976d2' },
  barraAlerta: { backgroundColor: '#ea580c' },
  barraExcedida: { backgroundColor: '#dc2626' },
  itemSaldo: { fontSize: 13, color: '#047857', marginTop: 8, fontWeight: '500' },
  accionesFila: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 12 },
  btnAccion: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
  },
  btnAccionTexto: { fontSize: 13, fontWeight: '600', color: '#334155' },
  btnEliminar: { backgroundColor: '#fef2f2' },
  btnEliminarTexto: { fontSize: 13, fontWeight: '600', color: '#b91c1c' },
});
