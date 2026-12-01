import { renderHook, act } from '@testing-library/react-native';
import { useRevisitOkFlow } from '../../src/hooks/useRevisitOkFlow';
import { revisitPhotosService } from '../../src/services/revisit-photos.service';
import { showToast } from '../../src/lib/toast';
import type { VisitItem } from '../../src/types/visit.types';

jest.mock('../../src/services/revisit-photos.service');
jest.mock('../../src/lib/toast', () => ({
  showToast: jest.fn(),
  apiErrorMessage: (_e: unknown, fallback: string) => fallback,
}));

const svc = revisitPhotosService as jest.Mocked<typeof revisitPhotosService>;

const baseItem: VisitItem = {
  id: 10,
  serviceId: 1,
  serviceName: 'Pintura',
  status: null,
  nonConformity: null,
  revisitPhotos: [],
  revisitValidation: null,
};
const p1 = { uri: 'file:///1.jpg' };
const p2 = { uri: 'file:///2.jpg' };

function setup(item: VisitItem, evaluateOk = jest.fn().mockResolvedValue(undefined)) {
  const onDone = jest.fn();
  const hook = renderHook(() => useRevisitOkFlow(item, evaluateOk, onDone));
  return { ...hook, evaluateOk, onDone };
}

describe('useRevisitOkFlow', () => {
  beforeEach(() => jest.resetAllMocks());

  it('confirm desabilitado com 0 fotos', () => {
    const { result } = setup(baseItem);
    expect(result.current.canConfirm).toBe(false);
  });

  it('habilitado com 1 foto local', () => {
    const { result } = setup(baseItem);
    act(() => result.current.addPhoto(p1));
    expect(result.current.canConfirm).toBe(true);
  });

  it('habilitado com foto ja enviada (existente) e sem fotos locais', () => {
    const { result } = setup({ ...baseItem, status: 'OK', revisitPhotos: [{ id: 1, url: 'u' }] });
    expect(result.current.canConfirm).toBe(true);
    expect(result.current.totalPhotos).toBe(1);
  });

  it('nao chama o PATCH antes dos uploads terminarem', async () => {
    let resolveUpload: (v: { id: number; url: string; uploadedAt: string }) => void = () => undefined;
    svc.add.mockReturnValueOnce(new Promise((res) => { resolveUpload = res; }));
    const { result, evaluateOk, onDone } = setup(baseItem);
    act(() => result.current.addPhoto(p1));

    let pending: Promise<void> = Promise.resolve();
    act(() => { pending = result.current.confirm(); });
    expect(evaluateOk).not.toHaveBeenCalled();

    await act(async () => {
      resolveUpload({ id: 5, url: 'u', uploadedAt: 'x' });
      await pending;
    });
    expect(svc.add).toHaveBeenCalledWith(10, p1);
    expect(evaluateOk).toHaveBeenCalledWith(10);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('falha no meio: toast, sem PATCH, e retry so reenvia as que faltam', async () => {
    svc.add
      .mockResolvedValueOnce({ id: 5, url: 'u1', uploadedAt: 'x' })
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce({ id: 6, url: 'u2', uploadedAt: 'x' });
    const { result, evaluateOk, onDone } = setup(baseItem);
    act(() => { result.current.addPhoto(p1); result.current.addPhoto(p2); });

    await act(async () => { await result.current.confirm(); });
    expect(showToast).toHaveBeenCalledWith('error', expect.any(String));
    expect(evaluateOk).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
    expect(result.current.localPhotos).toEqual([p2]);
    expect(result.current.existingPhotos).toHaveLength(1);

    await act(async () => { await result.current.confirm(); });
    expect(svc.add).toHaveBeenCalledTimes(3);
    expect(svc.add).toHaveBeenLastCalledWith(10, p2);
    expect(evaluateOk).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('falha no PATCH: retry refaz apenas o PATCH', async () => {
    svc.add.mockResolvedValue({ id: 5, url: 'u1', uploadedAt: 'x' });
    const evaluateOk = jest.fn().mockRejectedValueOnce(new Error('400')).mockResolvedValueOnce(undefined);
    const { result, onDone } = setup(baseItem, evaluateOk);
    act(() => result.current.addPhoto(p1));

    await act(async () => { await result.current.confirm(); });
    expect(onDone).not.toHaveBeenCalled();
    expect(result.current.canConfirm).toBe(true);

    await act(async () => { await result.current.confirm(); });
    expect(svc.add).toHaveBeenCalledTimes(1);
    expect(evaluateOk).toHaveBeenCalledTimes(2);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('com foto existente apenas, confirma sem upload', async () => {
    const { result, evaluateOk, onDone } = setup({ ...baseItem, status: 'OK', revisitPhotos: [{ id: 1, url: 'u' }] });
    await act(async () => { await result.current.confirm(); });
    expect(svc.add).not.toHaveBeenCalled();
    expect(evaluateOk).toHaveBeenCalledWith(10);
    expect(onDone).toHaveBeenCalled();
  });

  it('duplo toque simultaneo dispara um unico fluxo', async () => {
    svc.add.mockResolvedValue({ id: 5, url: 'u', uploadedAt: 'x' });
    const { result, evaluateOk } = setup(baseItem);
    act(() => result.current.addPhoto(p1));
    await act(async () => {
      await Promise.all([result.current.confirm(), result.current.confirm()]);
    });
    expect(svc.add).toHaveBeenCalledTimes(1);
    expect(evaluateOk).toHaveBeenCalledTimes(1);
  });

  it('falha de upload chama onUploadFailed', async () => {
    svc.add.mockRejectedValueOnce(new Error('boom'));
    const onDone = jest.fn();
    const onUploadFailed = jest.fn();
    const { result } = renderHook(() => useRevisitOkFlow(baseItem, jest.fn(), onDone, onUploadFailed));
    act(() => result.current.addPhoto(p1));
    await act(async () => { await result.current.confirm(); });
    expect(onUploadFailed).toHaveBeenCalledTimes(1);
  });

  it('conclusao e ignorada se outro item esta selecionado agora', async () => {
    let resolvePatch: () => void = () => undefined;
    const evaluateOk = jest.fn(() => new Promise<void>((res) => { resolvePatch = res; }));
    const onDone = jest.fn();
    const hook = renderHook(
      ({ it }: { it: VisitItem }) => useRevisitOkFlow(it, evaluateOk, onDone),
      { initialProps: { it: { ...baseItem, revisitPhotos: [{ id: 1, url: 'u' }] } } },
    );
    let pending: Promise<void> = Promise.resolve();
    act(() => { pending = hook.result.current.confirm(); });
    hook.rerender({ it: { ...baseItem, id: 99 } });
    await act(async () => { resolvePatch(); await pending; });
    expect(onDone).not.toHaveBeenCalled();
  });
});
