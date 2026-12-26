import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

jest.mock('../src/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
      onAuthStateChange: jest.fn(),
      signOut: jest.fn(),
    },
    from: jest.fn(),
    functions: { invoke: jest.fn() },
  },
}));

import AnalisisScreen from '../src/screens/AnalisisScreen';
import { useFinanzasStore } from '../src/store/useFinanzasStore';

const CATEGORIAS = [
  { id: 'c1', nombre: 'Alimentación', icono: 'utensils' },
  { id: 'c2', nombre: 'Transporte', icono: 'car' },
];

const GASTOS = [
  {
    id: 'g1',
    userId: 'u1',
    monto: 75000,
    descripcion: 'Mercado',
    categoriaId: 'c1',
    origen: 'texto' as const,
    creadoEn: '2026-10-12T15:00:00Z',
  },
  {
    id: 'g2',
    userId: 'u1',
    monto: 50000,
    descripcion: 'Almuerzos',
    categoriaId: 'c1',
    origen: 'texto' as const,
    creadoEn: '2026-09-18T15:00:00Z',
  },
];

let cargarInsightMock: jest.Mock;
let generarAnalisisIAMock: jest.Mock;
let preguntarIAMock: jest.Mock;
let limpiarErrorIAMock: jest.Mock;

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-10-15T15:00:00Z') });

  cargarInsightMock = jest.fn().mockResolvedValue(undefined);
  generarAnalisisIAMock = jest.fn().mockResolvedValue(true);
  preguntarIAMock = jest.fn().mockResolvedValue(true);
  limpiarErrorIAMock = jest.fn();

  useFinanzasStore.setState({
    session: { user: { id: 'u1' } } as any,
    gastos: GASTOS,
    categorias: CATEGORIAS,
    presupuestos: [],
    insightIA: null,
    analizandoIA: false,
    consultandoIA: false,
    errorIA: null,
    ultimaConsultaIA: null,
    cargando: false,
    error: null,
    cargarInsight: cargarInsightMock,
    generarAnalisisIA: generarAnalisisIAMock,
    preguntarIA: preguntarIAMock,
    limpiarErrorIA: limpiarErrorIAMock,
  });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('AnalisisScreen', () => {
  it('muestra comparativa mensual y carga el insight en caché al montar', async () => {
    await render(<AnalisisScreen />);

    expect(cargarInsightMock).toHaveBeenCalledWith('2026-10');
    expect(screen.getByTestId('analisis-total-mes').props.children).toBe('$75.000');
    expect(screen.getByTestId('analisis-total-anterior').props.children).toBe('$50.000');
    expect(screen.getByTestId('analisis-variacion').props.children).toBe('+50% (+$25.000)');
    expect(screen.getByTestId('analisis-cat-c1').props.children).toBe('$75.000');
  });

  it('muestra resumen, alertas y recomendaciones cuando existe insightIA del mes', async () => {
    useFinanzasStore.setState({
      insightIA: {
        mes: '2026-10',
        resumen: 'Subiste tu gasto en Alimentación un 50%.',
        alertas: ['Alimentación concentra el 100% del mes'],
        recomendaciones: ['Planea un menú semanal'],
        modelo: 'gpt-4o-mini',
        generadoEn: '2026-10-15T16:00:00Z',
      },
    });

    await render(<AnalisisScreen />);

    expect(screen.getByTestId('ia-resumen').props.children).toBe(
      'Subiste tu gasto en Alimentación un 50%.'
    );
    expect(screen.getByTestId('ia-alertas')).toBeTruthy();
    expect(screen.getByTestId('ia-recomendaciones')).toBeTruthy();
    expect(screen.getByText('Actualizar análisis')).toBeTruthy();
  });

  it('invoca generarAnalisisIA al pulsar el botón principal', async () => {
    await render(<AnalisisScreen />);

    await fireEvent.press(screen.getByTestId('btn-generar-analisis'));

    await waitFor(() => {
      expect(generarAnalisisIAMock).toHaveBeenCalledWith('2026-10');
    });
  });

  it('permite escribir una pregunta, enviarla y ver la respuesta de la IA', async () => {
    const { rerender } = await render(<AnalisisScreen />);

    await fireEvent.changeText(screen.getByTestId('input-pregunta-ia'), '¿En qué gasté más?');
    await fireEvent.press(screen.getByTestId('btn-preguntar-ia'));

    await waitFor(() => {
      expect(preguntarIAMock).toHaveBeenCalledWith('2026-10', '¿En qué gasté más?');
    });

    useFinanzasStore.setState({
      ultimaConsultaIA: {
        pregunta: '¿En qué gasté más?',
        respuesta: 'En Alimentación ($75.000).',
        modelo: 'gpt-4o-mini',
        respondidoEn: '2026-10-15T16:10:00Z',
      },
    });
    await rerender(<AnalisisScreen />);

    expect(screen.getByTestId('ia-respuesta')).toBeTruthy();
  });

  it('muestra errorIA cuando ocurre un fallo', async () => {
    useFinanzasStore.setState({ errorIA: 'Error temporal con OpenAI' });
    await render(<AnalisisScreen />);
    expect(screen.getByTestId('error-ia').props.children).toBe('Error temporal con OpenAI');
  });
});
