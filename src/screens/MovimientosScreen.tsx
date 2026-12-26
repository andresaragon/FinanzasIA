import { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { formatearFechaBogota, nombreMes } from '../lib/analisis';
import { formatearCOP } from '../lib/formato';
import {
  filtrarGastos,
  mesesDisponibles,
  resumenFiltrado,
  SIN_CATEGORIA_FILTRO,
} from '../lib/movimientos';
import { parsearMonto, validarGasto } from '../lib/validacion';
import { useFinanzasStore } from '../store/useFinanzasStore';
import type { Gasto } from '../types';

export default function MovimientosScreen() {
  const gastos = useFinanzasStore((s) => s.gastos);
  const categorias = useFinanzasStore((s) => s.categorias);
  const errorStore = useFinanzasStore((s) => s.error);
  const agregarGasto = useFinanzasStore((s) => s.agregarGasto);
  const actualizarGasto = useFinanzasStore((s) => s.actualizarGasto);
  const eliminarGasto = useFinanzasStore((s) => s.eliminarGasto);
  const limpiarError = useFinanzasStore((s) => s.limpiarError);

  const [monto, setMonto] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [errores, setErrores] = useState<{ monto?: string; descripcion?: string }>({});
  const [guardando, setGuardando] = useState(false);
  const [eliminandoId, setEliminandoId] = useState<string | null>(null);

  const [filtroMes, setFiltroMes] = useState<string | null>(null);
  const [filtroCategoriaId, setFiltroCategoriaId] = useState<string | null>(null);

  const mapaCategorias = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const cat of categorias) {
      mapa.set(cat.id, cat.nombre);
    }
    return mapa;
  }, [categorias]);

  const meses = useMemo(() => mesesDisponibles(gastos), [gastos]);
  const gastosFiltrados = useMemo(
    () =>
      filtrarGastos(
        gastos,
        { mes: filtroMes, categoriaId: filtroCategoriaId },
        categorias
      ),
    [gastos, filtroMes, filtroCategoriaId, categorias]
  );
  const resumen = useMemo(() => resumenFiltrado(gastosFiltrados), [gastosFiltrados]);
  const hayFiltrosActivos = filtroMes !== null || filtroCategoriaId !== null;

  const limpiarFormulario = () => {
    setMonto('');
    setDescripcion('');
    setCategoriaId(null);
    setEditandoId(null);
    setErrores({});
  };

  const handleGuardar = async () => {
    if (guardando) return;
    limpiarError();

    const montoNumerico = parsearMonto(monto);
    const resultado = validarGasto({ monto: montoNumerico, descripcion });

    if (!resultado.ok) {
      setErrores(resultado.errores);
      return;
    }

    setErrores({});
    setGuardando(true);
    try {
      const guardado =
        editandoId && actualizarGasto
          ? await actualizarGasto(editandoId, {
              monto: montoNumerico!,
              descripcion: descripcion.trim(),
              categoriaId,
            })
          : await agregarGasto({
              monto: montoNumerico!,
              descripcion: descripcion.trim(),
              categoriaId,
              origen: 'texto',
            });

      if (guardado) {
        limpiarFormulario();
      }
    } finally {
      setGuardando(false);
    }
  };

  const handleEditar = (item: Gasto) => {
    limpiarError();
    setErrores({});
    setEditandoId(item.id);
    setMonto(String(Math.round(item.monto)));
    setDescripcion(item.descripcion);
    setCategoriaId(item.categoriaId);
  };

  const handleEliminar = async (item: Gasto) => {
    if (eliminandoId || !eliminarGasto) return;
    limpiarError();
    setEliminandoId(item.id);
    try {
      const ok = await eliminarGasto(item.id);
      if (ok && editandoId === item.id) {
        limpiarFormulario();
      }
    } finally {
      setEliminandoId(null);
    }
  };

  const headerElement = (
    <View style={styles.formulario}>
      <Text style={styles.titulo}>{editandoId ? 'Editar gasto' : 'Nuevo gasto'}</Text>

      <Text style={styles.label}>Monto</Text>
      <TextInput
        testID="input-monto"
        style={styles.input}
        value={monto}
        onChangeText={(text) => {
          setMonto(text);
          if (errores.monto) {
            setErrores((prev) => ({ ...prev, monto: undefined }));
          }
        }}
        placeholder="Ej: 12.500"
        keyboardType="numeric"
      />
      {errores.monto ? (
        <Text testID="error-monto" style={styles.errorTexto}>
          {errores.monto}
        </Text>
      ) : null}

      <Text style={styles.label}>Descripción</Text>
      <TextInput
        testID="input-descripcion"
        style={styles.input}
        value={descripcion}
        onChangeText={(text) => {
          setDescripcion(text);
          if (errores.descripcion) {
            setErrores((prev) => ({ ...prev, descripcion: undefined }));
          }
        }}
        placeholder="Ej: Almuerzo"
      />
      {errores.descripcion ? (
        <Text testID="error-descripcion" style={styles.errorTexto}>
          {errores.descripcion}
        </Text>
      ) : null}

      <Text style={styles.label}>Categoría</Text>
      <View style={styles.categoriasContenedor}>
        {categorias.map((cat) => {
          const seleccionada = categoriaId === cat.id;
          return (
            <Pressable
              key={cat.id}
              testID={`categoria-${cat.id}`}
              accessibilityState={{ selected: seleccionada }}
              aria-selected={seleccionada}
              onPress={() => setCategoriaId(seleccionada ? null : cat.id)}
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

      {errorStore ? (
        <Text testID="error-guardado" style={styles.errorGuardadoTexto}>
          {errorStore}
        </Text>
      ) : null}

      <Pressable
        testID="btn-guardar"
        onPress={handleGuardar}
        disabled={guardando}
        style={[styles.btnGuardar, guardando && styles.btnGuardarDeshabilitado]}
      >
        <Text style={styles.btnGuardarTexto}>
          {editandoId ? 'Actualizar' : 'Guardar'}
        </Text>
      </Pressable>

      {editandoId ? (
        <Pressable
          testID="btn-cancelar-edicion"
          onPress={() => {
            limpiarError();
            limpiarFormulario();
          }}
          style={styles.btnCancelar}
        >
          <Text style={styles.btnCancelarTexto}>Cancelar edición</Text>
        </Pressable>
      ) : null}

      <View style={styles.historialHeader}>
        <Text style={[styles.titulo, { marginBottom: 4 }]}>Historial de movimientos</Text>
        <Text testID="resumen-filtrado" style={styles.resumenTexto}>
          {`${resumen.cantidad} ${resumen.cantidad === 1 ? 'movimiento' : 'movimientos'} · ${formatearCOP(resumen.total)}`}
        </Text>
      </View>

      {gastos.length > 0 ? (
        <View style={styles.filtrosBloque}>
          {meses.length > 0 ? (
            <View style={styles.filtroGrupo}>
              <Text style={styles.filtroLabel}>Filtrar por mes</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filtroChipsFila}
              >
                <Pressable
                  testID="filtro-mes-todos"
                  accessibilityState={{ selected: filtroMes === null }}
                  onPress={() => setFiltroMes(null)}
                  style={[
                    styles.filtroChip,
                    filtroMes === null && styles.filtroChipActivo,
                  ]}
                >
                  <Text
                    style={[
                      styles.filtroChipTexto,
                      filtroMes === null && styles.filtroChipTextoActivo,
                    ]}
                  >
                    Todos
                  </Text>
                </Pressable>
                {meses.map((mes) => {
                  const activo = filtroMes === mes;
                  return (
                    <Pressable
                      key={mes}
                      testID={`filtro-mes-${mes}`}
                      accessibilityState={{ selected: activo }}
                      onPress={() => setFiltroMes(activo ? null : mes)}
                      style={[styles.filtroChip, activo && styles.filtroChipActivo]}
                    >
                      <Text
                        style={[
                          styles.filtroChipTexto,
                          activo && styles.filtroChipTextoActivo,
                        ]}
                      >
                        {nombreMes(mes)}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          <View style={styles.filtroGrupo}>
            <Text style={styles.filtroLabel}>Filtrar por categoría</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filtroChipsFila}
            >
              <Pressable
                testID="filtro-cat-todas"
                accessibilityState={{ selected: filtroCategoriaId === null }}
                onPress={() => setFiltroCategoriaId(null)}
                style={[
                  styles.filtroChip,
                  filtroCategoriaId === null && styles.filtroChipActivo,
                ]}
              >
                <Text
                  style={[
                    styles.filtroChipTexto,
                    filtroCategoriaId === null && styles.filtroChipTextoActivo,
                  ]}
                >
                  Todas
                </Text>
              </Pressable>
              {categorias.map((cat) => {
                const activo = filtroCategoriaId === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    testID={`filtro-cat-${cat.id}`}
                    accessibilityState={{ selected: activo }}
                    onPress={() => setFiltroCategoriaId(activo ? null : cat.id)}
                    style={[styles.filtroChip, activo && styles.filtroChipActivo]}
                  >
                    <Text
                      style={[
                        styles.filtroChipTexto,
                        activo && styles.filtroChipTextoActivo,
                      ]}
                    >
                      {cat.nombre}
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                testID="filtro-cat-sin-categoria"
                accessibilityState={{ selected: filtroCategoriaId === SIN_CATEGORIA_FILTRO }}
                onPress={() =>
                  setFiltroCategoriaId(
                    filtroCategoriaId === SIN_CATEGORIA_FILTRO ? null : SIN_CATEGORIA_FILTRO
                  )
                }
                style={[
                  styles.filtroChip,
                  filtroCategoriaId === SIN_CATEGORIA_FILTRO && styles.filtroChipActivo,
                ]}
              >
                <Text
                  style={[
                    styles.filtroChipTexto,
                    filtroCategoriaId === SIN_CATEGORIA_FILTRO &&
                      styles.filtroChipTextoActivo,
                  ]}
                >
                  Sin categoría
                </Text>
              </Pressable>
            </ScrollView>
          </View>

          {hayFiltrosActivos ? (
            <Pressable
              testID="btn-limpiar-filtros"
              onPress={() => {
                setFiltroMes(null);
                setFiltroCategoriaId(null);
              }}
              style={styles.btnLimpiarFiltros}
            >
              <Text style={styles.btnLimpiarFiltrosTexto}>Limpiar filtros</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );

  return (
    <FlatList
      style={styles.container}
      data={gastosFiltrados}
      keyExtractor={(g) => g.id}
      ListHeaderComponent={headerElement}
      ListEmptyComponent={
        <Text style={styles.hint}>
          {hayFiltrosActivos
            ? 'No hay movimientos que coincidan con los filtros.'
            : 'Sin movimientos todavía.'}
        </Text>
      }
      renderItem={({ item }) => {
        const nombreCategoria =
          (item.categoriaId && mapaCategorias.get(item.categoriaId)) || 'Sin categoría';
        const fechaCorta = formatearFechaBogota(item.creadoEn).slice(0, 10);
        const enEdicion = editandoId === item.id;

        return (
          <View
            testID={`gasto-item-${item.id}`}
            style={[styles.fila, enEdicion && styles.filaEnEdicion]}
          >
            <View style={styles.filaInfo}>
              <View style={styles.filaSuperior}>
                <Text style={styles.descripcion}>{item.descripcion}</Text>
                <Text style={styles.monto}>{formatearCOP(item.monto)}</Text>
              </View>
              <Text style={styles.metaTexto}>{`${nombreCategoria} · ${fechaCorta}`}</Text>
              <View style={styles.accionesFila}>
                <Pressable
                  testID={`btn-editar-gasto-${item.id}`}
                  onPress={() => handleEditar(item)}
                  style={styles.btnAccion}
                >
                  <Text style={styles.btnAccionTexto}>Editar</Text>
                </Pressable>
                <Pressable
                  testID={`btn-eliminar-gasto-${item.id}`}
                  onPress={() => handleEliminar(item)}
                  disabled={eliminandoId !== null}
                  style={[
                    styles.btnAccion,
                    styles.btnEliminar,
                    eliminandoId !== null && styles.btnGuardarDeshabilitado,
                  ]}
                >
                  <Text style={styles.btnEliminarTexto}>
                    {eliminandoId === item.id ? 'Eliminando…' : 'Eliminar'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        );
      }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 20, paddingBottom: 36 },
  formulario: { marginBottom: 12 },
  titulo: { fontSize: 18, fontWeight: '700', marginBottom: 12, color: '#111' },
  label: { fontSize: 13, fontWeight: '600', color: '#555', marginTop: 10, marginBottom: 4 },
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
  errorGuardadoTexto: {
    color: '#d32f2f',
    fontSize: 13,
    marginTop: 8,
    backgroundColor: '#ffebee',
    padding: 8,
    borderRadius: 6,
  },
  categoriasContenedor: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  categoriaChip: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#f5f5f5',
  },
  categoriaChipSeleccionada: {
    backgroundColor: '#2e7d32',
    borderColor: '#2e7d32',
  },
  categoriaTexto: { fontSize: 13, color: '#333' },
  categoriaTextoSeleccionado: { color: '#fff', fontWeight: '600' },
  btnGuardar: {
    backgroundColor: '#1976d2',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 16,
  },
  btnGuardarDeshabilitado: {
    opacity: 0.6,
  },
  btnGuardarTexto: { color: '#fff', fontSize: 16, fontWeight: '600' },
  btnCancelar: {
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
    backgroundColor: '#f1f5f9',
  },
  btnCancelarTexto: { color: '#334155', fontSize: 14, fontWeight: '600' },
  historialHeader: { marginTop: 28, marginBottom: 10 },
  resumenTexto: { fontSize: 13, color: '#555', fontWeight: '500' },
  filtrosBloque: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#e2e8f0',
  },
  filtroGrupo: { gap: 6 },
  filtroLabel: { fontSize: 12, fontWeight: '600', color: '#475569' },
  filtroChipsFila: { gap: 8 },
  filtroChip: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#fff',
  },
  filtroChipActivo: {
    backgroundColor: '#0f766e',
    borderColor: '#0f766e',
  },
  filtroChipTexto: { fontSize: 12, color: '#334155' },
  filtroChipTextoActivo: { color: '#fff', fontWeight: '600' },
  btnLimpiarFiltros: { alignSelf: 'flex-start' },
  btnLimpiarFiltrosTexto: { fontSize: 12, color: '#0f766e', fontWeight: '600' },
  hint: { color: '#999', marginTop: 12 },
  fila: {
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#eee',
  },
  filaEnEdicion: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  filaInfo: { gap: 4 },
  filaSuperior: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  descripcion: { fontSize: 15, fontWeight: '500', color: '#111', flex: 1 },
  monto: { fontSize: 15, fontWeight: '700', color: '#111' },
  metaTexto: { fontSize: 12, color: '#666' },
  accionesFila: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 6,
  },
  btnAccion: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
  },
  btnAccionTexto: { fontSize: 12, fontWeight: '600', color: '#334155' },
  btnEliminar: { backgroundColor: '#fef2f2' },
  btnEliminarTexto: { fontSize: 12, fontWeight: '600', color: '#b91c1c' },
});
