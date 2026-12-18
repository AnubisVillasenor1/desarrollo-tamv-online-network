import { afterEach, describe, expect, it, vi } from 'vitest';
import { WANClient } from '../../src/multimodal/wan/wan-i2v';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('WAN image URL uploads', () => {
  it('rejects insecure image URL schemes before contacting Gradio', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const client = new WANClient();

    await expect(
      client.generateVideo({ url: 'http://169.254.169.254/latest/meta-data/' }),
    ).rejects.toThrow('IMAGE_URL_SCHEME_NOT_ALLOWED');

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects image URLs outside the configured Gradio origin before contacting Gradio', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const client = new WANClient();

    await expect(
      client.generateVideo({ url: 'https://attacker.example/image.png' }),
    ).rejects.toThrow('IMAGE_URL_ORIGIN_NOT_ALLOWED');

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('allows canonical HTTPS URLs on the configured Gradio origin', async () => {
    const client = new WANClient();
    const result = (client as unknown as {
      prepareImageInput(input: { url: string }): Record<string, unknown>;
    }).prepareImageInput({ url: 'https://kulkas2pintu-wan777.hf.space/file=image.png' });

    expect(result.url).toBe('https://kulkas2pintu-wan777.hf.space/file=image.png');
  });

  it('rejects URL-like strings passed to the base64 upload API', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const client = new WANClient();

    await expect(
      client.uploadImage('https://attacker.example/image.png', 'image.png', 'image/png'),
    ).rejects.toThrow('IMAGE_URL_SCHEME_NOT_ALLOWED');

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
