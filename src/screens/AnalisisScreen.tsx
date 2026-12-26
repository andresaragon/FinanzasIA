import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  compararMeses,
  formatearFechaBogota,
  formatearVariacion,
  nombreMes,
} from '../lib/analisis';
import { formatearCOP } from '../lib/formato';
import { mesBogota } from '../lib/resumen';
import { useFinanzasStore } from '../store/useFinanzasStore';

const PREGUNTAS_RAPIDAS = [
  '¿En qué gasté más este mes?',
  '¿Qué categoría subió frente al mes pasado?',
  '¿Dónde puedo ahorrar este mes?',
];

export default function AnalisisScreen() {
  const gastos = useFinanzasStore((s) => s.gastos);
  const categorias = useFinanzasStore((s) => s.categorias);
  const insightIA = useFinanzasStore((s) => s.insightIA);
  const analizandoIA = useFinanzasStore((s) => s.analizandoIA);
  const consultandoIA = useFinanzasStore((s) => s.consultandoIA);
  const errorIA = useFinanzasStore((s) => s.errorIA);
  const ultimaConsultaIA = useFinanzasStore((s) => s.ultimaConsultaIA);
  const cargarInsight = useFinanzasStore((s) => s.cargarInsight);
  const generarAnalisisIA = useFinanzasStore((s) => s.generarAnalisisIA);
  const preguntarIA = useFinanzasStore((s) => s.preguntarIA);
  const limpiarErrorIA = useFinanzasStore((s) => s.limpiarErrorIA);

  const [pregunta, setPregunta] = useState('');

  const mesActual = mesBogota(new Date().toISOString());
  const comparativa = compararMeses(gastos, categorias, mesActual);
  const tieneGastosMes = comparativa.cantidadGastosActual > 0;
  const insightDelMes = insightIA && insightIA.mes === mesActual ? insightIA : null;

  useEffect(() => {
    cargarInsight(mesActual);
  }, [mesActual]);

  const handleGenerar = async () => {
    limpiarErrorIA();
    await generarAnalisisIA(mesActual);
  };

  const handlePreguntar = async () => {
    limpiarErrorIA();
    const ok = await preguntarIA(mesActual, pregunta);
    if (ok) {
      setPregunta('');
    }
  };

  const variacionSubio = comparativa.diferencia > 0 && comparativa.totalAnterior > 0;
  const variacionBajo = comparativa.diferencia < 0 && comparativa.totalAnterior > 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.titulo}>Análisis</Text>
      <Text style={styles.subtitulo}>{nombreMes(mesActual)}</Text>

      {/* Sección 1: Comparativa mes a mes (cálculo local) */}
      <View style={styles.tarjeta}>
        <Text style={styles.seccionTitulo}>Comparativa mensual</Text>
        <View style={styles.resumenGrid}>
          <View style={styles.metricaCol}>
            <Text style={styles.metricaLabel}>Este mes</Text>
            <Text testID="analisis-total-mes" style={styles.metricaValor}>
              {formatearCOP(comparativa.totalActual)}
            </Text>
          </View>
          <View style={styles.metricaCol}>
            <Text style={styles.metricaLabel}>{nombreMes(comparativa.mesAnterior)}</Text>
            <Text testID="analisis-total-anterior" style={styles.metricaSecundaria}>
              {formatearCOP(comparativa.totalAnterior)}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.badgeVariacion,
            variacionSubio && styles.badgeAlerta,
            variacionBajo && styles.badgePositivo,
          ]}
        >
          <Text
            testID="analisis-variacion"
            style={[
              styles.badgeTexto,
              variacionSubio && styles.badgeTextoAlerta,
              variacionBajo && styles.badgeTextoPositivo,
            ]}
          >
            {formatearVariacion(
              comparativa.diferencia,
              comparativa.porcentajeCambio,
              comparativa.totalAnterior
            )}
          </Text>
        </View>

        {comparativa.porCategoria.length === 0 ? (
          <Text style={styles.hint}>
            Registra gastos para ver la comparativa por categoría.
          </Text>
        ) : (
          <View style={styles.listaCategorias}>
            {comparativa.porCategoria.map((fila) => {
              const testId = fila.categoriaId
                ? `analisis-cat-${fila.categoriaId}`
                : 'analisis-cat-sin-categoria';
              const anchoBarra = Math.max(0, Math.min(100, fila.porcentajeDelMes));

              return (
                <View key={fila.categoriaId ?? 'sin-categoria'} style={styles.catFila}>
                  <View style={styles.catHeader}>
                    <Text style={styles.catNombre}>{fila.nombre}</Text>
                    <Text testID={testId} style={styles.catMonto}>
                      {formatearCOP(fila.totalActual)}
                    </Text>
                  </View>
                  <View style={styles.barraFondo}>
                    <View style={[styles.barraRelleno, { width: `${anchoBarra}%` }]} />
                  </View>
                  <Text style={styles.catDetalle}>
                    {`${fila.porcentajeDelMes}% del mes · Mes anterior: ${formatearCOP(fila.totalAnterior)}`}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </View>

      {/* Sección 2: Resumen y recomendaciones con IA */}
      <View style={styles.tarjeta}>
        <Text style={styles.seccionTitulo}>Resumen con IA</Text>

        {errorIA ? (
          <Text testID="error-ia" style={styles.errorTexto}>
            {errorIA}
          </Text>
        ) : null}

        {insightDelMes ? (
          <View style={styles.insightContenedor}>
            <Text testID="ia-resumen" style={styles.insightResumen}>
              {insightDelMes.resumen}
            </Text>

            {insightDelMes.alertas.length > 0 ? (
              <View testID="ia-alertas" style={styles.bloqueAlertas}>
                <Text style={styles.bloqueAlertasTitulo}>Alertas</Text>
                {insightDelMes.alertas.map((alerta, idx) => (
                  <Text key={`alerta-${idx}`} style={styles.bloqueAlertasItem}>
                    {`• ${alerta}`}
                  </Text>
                ))}
              </View>
            ) : null}

            {insightDelMes.recomendaciones.length > 0 ? (
              <View testID="ia-recomendaciones" style={styles.bloqueRecomendaciones}>
                <Text style={styles.bloqueRecomendacionesTitulo}>Recomendaciones</Text>
                {insightDelMes.recomendaciones.map((rec, idx) => (
                  <Text key={`rec-${idx}`} style={styles.bloqueRecomendacionesItem}>
                    {`• ${rec}`}
                  </Text>
                ))}
              </View>
            ) : null}

            <Text style={styles.metaFecha}>
              {`Actualizado: ${formatearFechaBogota(insightDelMes.generadoEn)} (COT)`}
            </Text>
          </View>
        ) : (
          <Text style={styles.hint}>
            {tieneGastosMes
              ? 'Genera tu análisis mensual con IA para detectar patrones y oportunidades de ahorro.'
              : 'Registra algunos gastos en este mes para ver tu primer análisis con IA.'}
          </Text>
        )}

        <Pressable
          testID="btn-generar-analisis"
          onPress={handleGenerar}
          disabled={!tieneGastosMes || analizandoIA}
          style={[
            styles.btnPrimario,
            (!tieneGastosMes || analizandoIA) && styles.btnDeshabilitado,
          ]}
        >
          {analizandoIA ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.btnPrimarioTexto}>
              {insightDelMes ? 'Actualizar análisis' : 'Generar análisis con IA'}
            </Text>
          )}
        </Pressable>
      </View>

      {/* Sección 3: Pregunta libre sobre los gastos del mes */}
      <View style={styles.tarjeta}>
        <Text style={styles.seccionTitulo}>Pregunta sobre tus gastos</Text>
        <Text style={styles.subHint}>
          Haz una consulta rápida basada en tus movimientos de {nombreMes(mesActual)}.
        </Text>

        <View style={styles.chipsContenedor}>
          {PREGUNTAS_RAPIDAS.map((sugerencia) => (
            <Pressable
              key={sugerencia}
              onPress={() => setPregunta(sugerencia)}
              style={styles.chipSugerencia}
            >
              <Text style={styles.chipSugerenciaTexto}>{sugerencia}</Text>
            </Pressable>
          ))}
        </View>

        <TextInput
          testID="input-pregunta-ia"
          style={styles.input}
          value={pregunta}
          onChangeText={(texto) => {
            setPregunta(texto);
            if (errorIA) limpiarErrorIA();
          }}
          placeholder="Ej: ¿Cuánto gasté en alimentación esta semana?"
          multiline
          maxLength={500}
        />

        <Pressable
          testID="btn-preguntar-ia"
          onPress={handlePreguntar}
          disabled={!tieneGastosMes || consultandoIA || !pregunta.trim()}
          style={[
            styles.btnSecundario,
            (!tieneGastosMes || consultandoIA || !pregunta.trim()) && styles.btnDeshabilitado,
          ]}
        >
          {consultandoIA ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.btnPrimarioTexto}>Preguntar</Text>
          )}
        </Pressable>

        {ultimaConsultaIA ? (
          <View testID="ia-respuesta" style={styles.respuestaCaja}>
            <Text style={styles.respuestaPregunta}>{ultimaConsultaIA.pregunta}</Text>
            <Text style={styles.respuestaTexto}>{ultimaConsultaIA.respuesta}</Text>
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f7f8fa' },
  content: { padding: 20, paddingBottom: 36 },
  titulo: { fontSize: 24, fontWeight: '700', color: '#111' },
  subtitulo: { fontSize: 14, color: '#666', marginBottom: 16, marginTop: 2 },
  tarjeta: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#e5e7eb',
  },
  seccionTitulo: { fontSize: 16, fontWeight: '700', color: '#111', marginBottom: 12 },
  resumenGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  metricaCol: { flex: 1 },
  metricaLabel: { fontSize: 12, color: '#666', marginBottom: 4 },
  metricaValor: { fontSize: 24, fontWeight: '700', color: '#111' },
  metricaSecundaria: { fontSize: 20, fontWeight: '600', color: '#444' },
  badgeVariacion: {
    marginTop: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    alignSelf: 'flex-start',
  },
  badgeAlerta: { backgroundColor: '#fef2f2' },
  badgePositivo: { backgroundColor: '#ecfdf5' },
  badgeTexto: { fontSize: 13, fontWeight: '600', color: '#334155' },
  badgeTextoAlerta: { color: '#b91c1c' },
  badgeTextoPositivo: { color: '#047857' },
  listaCategorias: { marginTop: 16, gap: 12 },
  catFila: { gap: 4 },
  catHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  catNombre: { fontSize: 14, fontWeight: '600', color: '#222' },
  catMonto: { fontSize: 14, fontWeight: '700', color: '#111' },
  barraFondo: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#eef2f6',
    overflow: 'hidden',
  },
  barraRelleno: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#1976d2',
  },
  catDetalle: { fontSize: 12, color: '#666' },
  hint: { fontSize: 14, color: '#666', lineHeight: 20, marginTop: 4 },
  subHint: { fontSize: 13, color: '#666', marginBottom: 10 },
  errorTexto: {
    color: '#b91c1c',
    backgroundColor: '#fef2f2',
    padding: 10,
    borderRadius: 8,
    fontSize: 13,
    marginBottom: 12,
  },
  insightContenedor: { gap: 12, marginBottom: 12 },
  insightResumen: { fontSize: 15, color: '#222', lineHeight: 22 },
  bloqueAlertas: {
    backgroundColor: '#fff7ed',
    borderRadius: 8,
    padding: 12,
    gap: 4,
  },
  bloqueAlertasTitulo: { fontSize: 13, fontWeight: '700', color: '#c2410c', marginBottom: 2 },
  bloqueAlertasItem: { fontSize: 13, color: '#9a3412', lineHeight: 19 },
  bloqueRecomendaciones: {
    backgroundColor: '#f0fdf4',
    borderRadius: 8,
    padding: 12,
    gap: 4,
  },
  bloqueRecomendacionesTitulo: { fontSize: 13, fontWeight: '700', color: '#15803d', marginBottom: 2 },
  bloqueRecomendacionesItem: { fontSize: 13, color: '#166534', lineHeight: 19 },
  metaFecha: { fontSize: 11, color: '#888' },
  btnPrimario: {
    backgroundColor: '#1976d2',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 12,
  },
  btnSecundario: {
    backgroundColor: '#0f766e',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  btnDeshabilitado: { opacity: 0.5 },
  btnPrimarioTexto: { color: '#fff', fontSize: 15, fontWeight: '600' },
  chipsContenedor: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  chipSugerencia: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#f9fafb',
  },
  chipSugerenciaTexto: { fontSize: 12, color: '#374151' },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    backgroundColor: '#fafafa',
    minHeight: 44,
    textAlignVertical: 'top',
  },
  respuestaCaja: {
    marginTop: 12,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#f8fafc',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#cbd5e1',
    gap: 6,
  },
  respuestaPregunta: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  respuestaTexto: { fontSize: 14, color: '#334155', lineHeight: 21 },
});
