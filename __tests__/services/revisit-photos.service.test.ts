import MockAdapter from 'axios-mock-adapter';
import { api } from '../../src/services/api';
import { revisitPhotosService } from '../../src/services/revisit-photos.service';

const mock = new MockAdapter(api);

const params = {
  signature: 'sig',
  timestamp: 123,
  apiKey: 'key',
  cloudName: 'cloud',
  folder: 'f',
  transformation: 't',
};
const photo = { uri: 'file:///a.jpg', fileName: 'a.jpg', mimeType: 'image/jpeg' };
const saved = { id: 7, url: 'https://cdn/x.jpg', uploadedAt: '2026-01-01T00:00:00Z' };

describe('revisitPhotosService.add', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    mock.reset();
    global.fetch = originalFetch;
  });

  it('chama upload-params, Cloudinary e confirm em ordem', async () => {
    const order: string[] = [];
    mock.onGet('/revisit-validations/items/5/photos/upload-params').reply(() => {
      order.push('params');
      return [200, params];
    });
    global.fetch = jest.fn(async () => {
      order.push('cloudinary');
      return { ok: true, json: async () => ({ secure_url: 'https://c/u.jpg', public_id: 'pid' }) };
    }) as unknown as typeof fetch;
    mock.onPost('/revisit-validations/items/5/photos/confirm').reply(() => {
      order.push('confirm');
      return [201, saved];
    });

    const result = await revisitPhotosService.add(5, photo);

    expect(order).toEqual(['params', 'cloudinary', 'confirm']);
    expect(result).toEqual(saved);
    expect((global.fetch as jest.Mock).mock.calls[0][0]).toBe('https://api.cloudinary.com/v1_1/cloud/image/upload');
    expect(JSON.parse(mock.history.post[0].data)).toEqual({ url: 'https://c/u.jpg', publicId: 'pid' });
  });

  it('rejeita se upload-params falha e nao chama Cloudinary', async () => {
    mock.onGet('/revisit-validations/items/5/photos/upload-params').reply(403);
    global.fetch = jest.fn() as unknown as typeof fetch;
    await expect(revisitPhotosService.add(5, photo)).rejects.toThrow();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('rejeita se Cloudinary falha e nao chama confirm', async () => {
    mock.onGet('/revisit-validations/items/5/photos/upload-params').reply(200, params);
    global.fetch = jest.fn(async () => ({ ok: false, status: 500 })) as unknown as typeof fetch;
    await expect(revisitPhotosService.add(5, photo)).rejects.toThrow('Cloudinary upload failed');
    expect(mock.history.post).toHaveLength(0);
  });

  it('rejeita se confirm falha', async () => {
    mock.onGet('/revisit-validations/items/5/photos/upload-params').reply(200, params);
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({ secure_url: 'u', public_id: 'p' }),
    })) as unknown as typeof fetch;
    mock.onPost('/revisit-validations/items/5/photos/confirm').reply(400);
    await expect(revisitPhotosService.add(5, photo)).rejects.toThrow();
  });
});
