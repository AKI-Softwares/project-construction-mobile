import { useCallback, useMemo, useState } from 'react';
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
) {
  const [localPhotos, setLocalPhotos] = useState<LocalPhoto[]>([]);
  const [uploaded, setUploaded] = useState<Photo[]>([]);
  const [isSaving, setIsSaving] = useState(false);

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
    setIsSaving(false);
  }, []);

  const addPhoto = useCallback((photo: LocalPhoto) => setLocalPhotos((prev) => [...prev, photo]), []);
  const removeLocal = useCallback(
    (index: number) => setLocalPhotos((prev) => prev.filter((_, i) => i !== index)),
    [],
  );

  const confirm = useCallback(async () => {
    if (!item || isSaving || totalPhotos < 1) return;
    setIsSaving(true);
    try {
      for (const photo of localPhotos) {
        try {
          const saved = await revisitPhotosService.add(item.id, photo);
          setUploaded((prev) => [...prev, { id: saved.id, url: saved.url }]);
          setLocalPhotos((prev) => prev.filter((p) => p !== photo));
        } catch (err) {
          showToast('error', apiErrorMessage(err, 'Erro ao enviar foto. Tente novamente.'));
          return;
        }
      }
      try {
        await evaluateOk(item.id);
      } catch {
        return; // mensagem exibida via erro da mutation
      }
      onDone();
    } finally {
      setIsSaving(false);
    }
  }, [item, isSaving, totalPhotos, localPhotos, evaluateOk, onDone]);

  return { localPhotos, existingPhotos, totalPhotos, canConfirm, isSaving, addPhoto, removeLocal, confirm, reset };
}
