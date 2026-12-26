import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import MovimientosScreen from '../src/screens/MovimientosScreen';

const mockEstado: any = {};

jest.mock('../src/store/useFinanzasStore', () => ({
  useFinanzasStore: (selector?: (s: any) => any) => (selector ? selector(mockEstado) : mockEstado),
}));

const CATEGORIAS = [
  { id: 'c1', nombre: 'Alimentación', icono: null },
  { id: 'c2', nombre: 'Transporte', icono: null },
];

const GASTOS = [
  {
    id: 'g1',
    userId: 'u1',
    monto: 25000,
    descripcion: 'Almuerzo',
    categoriaId: 'c1',
    origen: 'texto' as const,
    creadoEn: '2026-10-15T18:00:00Z',
  },
  {
    id: 'g2',
    userId: 'u1',
    monto: 15000,
    descripcion: 'Taxi',
    categoriaId: 'c2',
    origen: 'texto' as const,
    creadoEn: '2026-09-20T18:00:00Z',
  },
  {
    id: 'g3',
    userId: 'u1',
    monto: 10000,
    descripcion: 'Propina',
    categoriaId: null,
    origen: 'texto' as const,
    creadoEn: '2026-10-12T15:00:00Z',
  },
];

beforeEach(() => {
  Object.assign(mockEstado, {
    gastos: GASTOS,
    categorias: CATEGORIAS,
    error: null,
    agregarGasto: jest.fn().mockResolvedValue(true),
    actualizarGasto: jest.fn().mockResolvedValue(true),
    eliminarGasto: jest.fn().mockResolvedValue(true),
    limpiarError: jest.fn(),
    cargar: jest.fn(),
  });
});

describe('MovimientosScreen: edición, eliminación y filtros', () => {
  it('filtra por mes y por categoría y actualiza el resumen filtrado', async () => {
    await render(<MovimientosScreen />);

    expect(screen.getByTestId('resumen-filtrado').props.children).toBe(
      '3 movimientos · $50.000'
    );

    await fireEvent.press(screen.getByTestId('filtro-mes-2026-10'));
    expect(screen.getByTestId('resumen-filtrado').props.children).toBe(
      '2 movimientos · $35.000'
    );
    expect(screen.queryByTestId('gasto-item-g1')).toBeTruthy();
    expect(screen.queryByTestId('gasto-item-g2')).toBeNull();

    await fireEvent.press(screen.getByTestId('filtro-cat-sin-categoria'));
    expect(screen.getByTestId('resumen-filtrado').props.children).toBe(
      '1 movimiento · $10.000'
    );
    expect(screen.queryByTestId('gasto-item-g3')).toBeTruthy();
    expect(screen.queryByTestId('gasto-item-g1')).toBeNull();

    await fireEvent.press(screen.getByTestId('btn-limpiar-filtros'));
    expect(screen.getByTestId('resumen-filtrado').props.children).toBe(
      '3 movimientos · $50.000'
    );
  });

  it('permite editar un gasto existente y llama actualizarGasto', async () => {
    await render(<MovimientosScreen />);

    await fireEvent.press(screen.getByTestId('btn-editar-gasto-g1'));
    expect((screen.getByTestId('input-monto').props as any).value).toBe('25000');
    expect((screen.getByTestId('input-descripcion').props as any).value).toBe('Almuerzo');

    await fireEvent.changeText(screen.getByTestId('input-monto'), '30.000');
    await fireEvent.changeText(screen.getByTestId('input-descripcion'), 'Almuerzo especial');
    await fireEvent.press(screen.getByTestId('btn-guardar'));

    await waitFor(() => expect(mockEstado.actualizarGasto).toHaveBeenCalledTimes(1));
    expect(mockEstado.actualizarGasto).toHaveBeenCalledWith('g1', {
      monto: 30000,
      descripcion: 'Almuerzo especial',
      categoriaId: 'c1',
    });
    expect(mockEstado.agregarGasto).not.toHaveBeenCalled();
  });

  it('elimina un gasto y limpia el formulario si se estaba editando ese gasto', async () => {
    await render(<MovimientosScreen />);

    await fireEvent.press(screen.getByTestId('btn-editar-gasto-g1'));
    expect(screen.getByTestId('btn-cancelar-edicion')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('btn-eliminar-gasto-g1'));

    await waitFor(() => {
      expect(mockEstado.eliminarGasto).toHaveBeenCalledWith('g1');
      expect((screen.getByTestId('input-monto').props as any).value).toBe('');
      expect(screen.queryByTestId('btn-cancelar-edicion')).toBeNull();
    });
  });
});
