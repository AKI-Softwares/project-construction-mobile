import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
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
jest.mock('@gorhom/bottom-sheet', () => {
  const R = require('react');
  const { View } = require('react-native');
  const BottomSheet = R.forwardRef(({ children }: { children: React.ReactNode }, ref: React.Ref<unknown>) => {
    R.useImperativeHandle(ref, () => ({ snapToIndex: jest.fn(), close: jest.fn() }));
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
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <EvaluationSheet item={props.item ?? item} visitId={1} onClose={jest.fn()} isReinspection={props.isReinspection} />
    </QueryClientProvider>,
  );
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
});
