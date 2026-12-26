import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

jest.mock('../src/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
      onAuthStateChange: jest.fn(),
      signOut: jest.fn(),
    },
    from: jest.fn(),
  },
}));

import PresupuestosScreen from '../src/screens/PresupuestosScreen';
import { useFinanzasStore } from '../src/store/useFinanzasStore';

const CATEGORIAS = [
  { id: 'c1', nombre: 'Alimentación', icono: 'utensils' },
  { id: 'c2', nombre: 'Transporte', icono: 'car' },
];

const GASTOS = [
  {
    id: 'g1',
    userId: 'u1',
    monto: 220000,
    descripcion: 'Mercado',
    categoriaId: 'c1',
    origen: 'texto' as const,
    creadoEn: '2026-10-10T15:00:00Z',
  },
];

let guardarPresupuestoMock: jest.Mock;
let eliminarPresupuestoMock: jest.Mock;
let limpiarErrorMock: jest.Mock;

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-10-15T15:00:00Z') });

  guardarPresupuestoMock = jest.fn().mockResolvedValue(true);
  eliminarPresupuestoMock = jest.fn().mockResolvedValue(true);
  limpiarErrorMock = jest.fn();

  useFinanzasStore.setState({
    session: { user: { id: 'u1' } } as any,
    gastos: GASTOS,
    categorias: CATEGORIAS,
    presupuestos: [
      { id: 'p1', categoriaId: 'c1', montoLimite: 200000, mes: '2026-10' },
    ],
    cargando: false,
    error: null,
    guardarPresupuesto: guardarPresupuestoMock,
    eliminarPresupuesto: eliminarPresupuestoMock,
    limpiarError: limpiarErrorMock,
  });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('PresupuestosScreen', () => {
  it('muestra totales del mes y estado excedido del presupuesto', async () => {
    await render(<PresupuestosScreen />);

    expect(screen.getByTestId('presupuestos-total-limite').props.children).toBe('$200.000');
    expect(screen.getByTestId('presupuestos-total-gastado').props.children).toBe('$220.000');
    expect(screen.getByTestId('presupuestos-total-disponible').props.children).toBe(
      'Excedido por: $20.000'
    );
    expect(screen.getByTestId('estado-presupuesto-p1').props.children).toBe('Excedido');
  });

  it('valida campos antes de guardar y muestra errores', async () => {
    await render(<PresupuestosScreen />);

    await fireEvent.press(screen.getByTestId('btn-guardar-presupuesto'));

    expect(guardarPresupuestoMock).not.toHaveBeenCalled();
    expect(screen.getByTestId('error-categoria')).toBeTruthy();
    expect(screen.getByTestId('error-limite')).toBeTruthy();
  });

  it('crea un presupuesto para una categoría seleccionada', async () => {
    await render(<PresupuestosScreen />);

    await fireEvent.press(screen.getByTestId('presupuesto-cat-c2'));
    await fireEvent.changeText(screen.getByTestId('input-limite'), '150.000');
    await fireEvent.press(screen.getByTestId('btn-guardar-presupuesto'));

    await waitFor(() => {
      expect(guardarPresupuestoMock).toHaveBeenCalledWith({
        categoriaId: 'c2',
        montoLimite: 150000,
        mes: '2026-10',
      });
    });
  });

  it('elimina un presupuesto al pulsar Eliminar', async () => {
    await render(<PresupuestosScreen />);

    await fireEvent.press(screen.getByTestId('btn-eliminar-p1'));

    await waitFor(() => {
      expect(eliminarPresupuestoMock).toHaveBeenCalledWith('p1');
    });
  });

  it('limpia el formulario si se elimina el presupuesto que se estaba editando', async () => {
    await render(<PresupuestosScreen />);

    await fireEvent.press(screen.getByTestId('btn-editar-p1'));
    expect(screen.getByTestId('input-limite').props.value).toBe('200000');

    await fireEvent.press(screen.getByTestId('btn-eliminar-p1'));

    await waitFor(() => {
      expect(eliminarPresupuestoMock).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('input-limite').props.value).toBe('');
    });
  });
});
