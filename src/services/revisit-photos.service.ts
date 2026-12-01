import { api } from './api';
import { uploadToCloudinary } from './photos.service';
import type { UploadParams } from './photos.service';
import type { LocalPhoto } from '@/types/nc.types';

export interface RevisitPhoto {
  id: number;
  url: string;
  uploadedAt: string;
}

async function getUploadParams(itemId: number): Promise<UploadParams> {
  return api
    .get<UploadParams>(`/revisit-validations/items/${itemId}/photos/upload-params`)
    .then((r) => r.data);
}

export const revisitPhotosService = {
  add: async (itemId: number, photo: LocalPhoto): Promise<RevisitPhoto> => {
    const params = await getUploadParams(itemId);
    const result = await uploadToCloudinary(params, photo);
    return api
      .post<RevisitPhoto>(`/revisit-validations/items/${itemId}/photos/confirm`, {
        url: result.secure_url,
        publicId: result.public_id,
      })
      .then((r) => r.data);
  },
};
