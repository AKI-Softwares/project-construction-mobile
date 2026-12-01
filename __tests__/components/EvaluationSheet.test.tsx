import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { EvaluationSheet } from '../../src/components/visits/EvaluationSheet';
import { visitsService } from '../../src/services/visits.service';
import type { VisitItem } from '../../src/types/visit.types';

jest.mock('../../src/services/visits.service');
jest.mock('../../src/services/revisit-photos.service');
jest.mock('../../src/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: new Proxy({}, { get: () => '#000' }),
  }),
}));
jest.mock('../../src/components/visits/PhotoGrid', () => ({ PhotoGrid: () => null }));
jest.mock('../../src/components/visits/NCForm', () => ({ NCForm: () => null }));
jest.mock('../../src/components/ui', () => {
  const { Pressable, Text } = require('react-native');
  const R = require('react');
  return {
    Button: ({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) =>
      R.createElement(Pressable, { onPress, disabled, accessibilityRole: 'button', accessibilityState: { disabled: !!disabled } }, R.createElement(Text, null, label)),
  };
});
jest.mock('../../src/lib/toast', () => ({ showToast: jest.fn(), apiErrorMessage: () => 'err' }));
const mockSheet: { onChange?: (i: number) => void; snapToIndex: jest.Mock } = { snapToIndex: jest.fn() };
jest.mock('@gorhom/bottom-sheet', () => {
  const R = require('react');
  const { View } = require('react-native');
  const BottomSheet = R.forwardRef(({ children, onChange }: { children: React.ReactNode; onChange?: (i: number) => void }, ref: React.Ref<unknown>) => {
    mockSheet.onChange = onChange;
    R.useImperativeHandle(ref, () => ({ snapToIndex: mockSheet.snapToIndex, close: jest.fn() }));
    return R.createElement(View, null, children);
  });
  return {
    __esModule: true,
    default: BottomSheet,
    BottomSheetBackdrop: () => null,
    BottomSheetScrollView: ({ children }: { children: React.ReactNode }) => R.createElement(View, null, children),
  };
});

const svc = visitsService as jest.Mocked<typeof visitsService>;

const item: VisitItem = {
  id: 10,
  serviceId: 1,
  serviceName: 'Pintura',
  status: null,
  nonConformity: null,
  revisitPhotos: [],
  revisitValidation: null,
};

function renderSheet(props: { isReinspection: boolean; item?: VisitItem }) {
  const onClose = jest.fn();
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const utils = render(
    <QueryClientProvider client={client}>
      <EvaluationSheet item={props.item ?? item} visitId={1} onClose={onClose} isReinspection={props.isReinspection} />
    </QueryClientProvider>,
  );
  return { ...utils, onClose };
}

describe('EvaluationSheet CONFORME', () => {
  beforeEach(() => jest.resetAllMocks());

  it('INITIAL: chama o PATCH imediatamente', async () => {
    svc.evaluateItem.mockResolvedValue({ ...item, status: 'OK' });
    const { getByText } = renderSheet({ isReinspection: false });
    fireEvent.press(getByText('✓  CONFORME'));
    await waitFor(() => expect(svc.evaluateItem).toHaveBeenCalledWith(1, 10, 'OK'));
  });

  it('REINSPECTION: nao chama o PATCH, mostra o passo de fotos com confirmar desabilitado', () => {
    const { getByText, getAllByText, getByRole } = renderSheet({ isReinspection: true });
    fireEvent.press(getAllByText('✓  CONFORME')[0]);
    expect(svc.evaluateItem).not.toHaveBeenCalled();
    expect(getByText('CONFIRMAR CONFORME')).toBeTruthy();
    expect(getByRole('button', { name: 'CONFIRMAR CONFORME' }).props.accessibilityState.disabled).toBe(true);
  });

  it('REINSPECTION com foto existente: confirmar habilitado', () => {
    const { getAllByText, getByRole } = renderSheet({
      isReinspection: true,
      item: { ...item, status: 'OK', revisitPhotos: [{ id: 1, url: 'u' }] },
    });
    fireEvent.press(getAllByText('✓  CONFORME')[0]);
    expect(svc.evaluateItem).not.toHaveBeenCalled();
    expect(getByRole('button', { name: 'CONFIRMAR CONFORME' }).props.accessibilityState.disabled).toBe(false);
  });

  it('REINSPECTION: fechar o sheet durante o salvamento e ignorado', async () => {
    svc.evaluateItem.mockReturnValue(new Promise(() => undefined));
    const { getAllByText, getByText, onClose } = renderSheet({
      isReinspection: true,
      item: { ...item, status: 'OK', revisitPhotos: [{ id: 1, url: 'u' }] },
    });
    fireEvent.press(getAllByText('✓  CONFORME')[0]);
    fireEvent.press(getByText('CONFIRMAR CONFORME'));
    await waitFor(() => expect(svc.evaluateItem).toHaveBeenCalledTimes(1));
    mockSheet.snapToIndex.mockClear();
    act(() => mockSheet.onChange?.(-1));
    expect(onClose).not.toHaveBeenCalled();
    expect(mockSheet.snapToIndex).toHaveBeenCalledWith(1);
  });

  it('REINSPECTION: duplo toque em confirmar dispara um unico fluxo', async () => {
    svc.evaluateItem.mockReturnValue(new Promise(() => undefined));
    const { getAllByText, getByText } = renderSheet({
      isReinspection: true,
      item: { ...item, status: 'OK', revisitPhotos: [{ id: 1, url: 'u' }] },
    });
    fireEvent.press(getAllByText('✓  CONFORME')[0]);
    fireEvent.press(getByText('CONFIRMAR CONFORME'));
    fireEvent.press(getByText('CONFIRMAR CONFORME'));
    await waitFor(() => expect(svc.evaluateItem).toHaveBeenCalledTimes(1));
  });
});
