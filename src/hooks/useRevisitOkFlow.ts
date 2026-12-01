import { useCallback, useMemo, useRef, useState } from 'react';
import { showToast, apiErrorMessage } from '@/lib/toast';
import { revisitPhotosService } from '@/services/revisit-photos.service';
import type { LocalPhoto } from '@/types/nc.types';
import type { Photo, VisitItem } from '@/types/visit.types';

/**
 * Orquestra o fluxo "CONFORME" de uma reinspeção: sobe as fotos novas (uma a uma),
 * depois chama o PATCH de avaliação. Fotos já enviadas saem de `localPhotos` e passam
 * a contar como existentes, então um retry nunca reenvia nada.
 */
export function useRevisitOkFlow(
  item: VisitItem | null,
  evaluateOk: (itemId: number) => Promise<unknown>,
  onDone: () => void,
  onUploadFailed?: () => void,
) {
  const [localPhotos, setLocalPhotos] = useState<LocalPhoto[]>([]);
  const [uploaded, setUploaded] = useState<Photo[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);
  const currentItemIdRef = useRef<number | null>(null);
  currentItemIdRef.current = item?.id ?? null;

  const existingPhotos = useMemo(() => {
    const base = item?.revisitPhotos ?? [];
    const ids = new Set(base.map((p) => p.id));
    return [...base, ...uploaded.filter((p) => !ids.has(p.id))];
  }, [item, uploaded]);

  const totalPhotos = localPhotos.length + existingPhotos.length;
  const canConfirm = totalPhotos >= 1 && !isSaving;

  const reset = useCallback(() => {
    setLocalPhotos([]);
    setUploaded([]);
    isSavingRef.current = false;
    setIsSaving(false);
  }, []);

  const addPhoto = useCallback((photo: LocalPhoto) => setLocalPhotos((prev) => [...prev, photo]), []);
  const removeLocal = useCallback(
    (index: number) => setLocalPhotos((prev) => prev.filter((_, i) => i !== index)),
    [],
  );

  const confirm = useCallback(async () => {
    if (!item || isSavingRef.current || totalPhotos < 1) return;
    const startedId = item.id;
    const stillSame = () => currentItemIdRef.current === startedId;
    isSavingRef.current = true;
    setIsSaving(true);
    try {
      for (const photo of localPhotos) {
        try {
          const saved = await revisitPhotosService.add(item.id, photo);
          if (!stillSame()) return;
          setUploaded((prev) => [...prev, { id: saved.id, url: saved.url }]);
          setLocalPhotos((prev) => prev.filter((p) => p !== photo));
        } catch (err) {
          onUploadFailed?.();
          if (stillSame()) showToast('error', apiErrorMessage(err, 'Erro ao enviar foto. Tente novamente.'));
          return;
        }
      }
      try {
        await evaluateOk(item.id);
      } catch {
        return; // mensagem exibida via erro da mutation
      }
      if (stillSame()) {
        isSavingRef.current = false; // libera o fechamento do sheet antes de onDone
        onDone();
      }
    } finally {
      if (stillSame()) {
        isSavingRef.current = false;
        setIsSaving(false);
      }
    }
  }, [item, totalPhotos, localPhotos, evaluateOk, onDone, onUploadFailed]);

  return { localPhotos, existingPhotos, totalPhotos, canConfirm, isSaving, isSavingRef, addPhoto, removeLocal, confirm, reset };
}
