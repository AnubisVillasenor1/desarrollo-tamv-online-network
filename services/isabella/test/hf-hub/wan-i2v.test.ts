import { afterEach, describe, expect, it, vi } from 'vitest';
import { WANClient } from '../../src/multimodal/wan/wan-i2v';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('WAN image upload and request validation', () => {
  const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a3ioAAAAASUVORK5CYII=';

  it('uploads Base64 image input and passes only verified Gradio FileData to the queue', async () => {
    let uploadedFile = false;
    let queuedImage: unknown;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/gradio_api/upload')) {
        uploadedFile = init?.body instanceof FormData;
        return new Response(JSON.stringify([{
          path: '/tmp/gradio/uploaded-image.png',
          orig_name: 'input.png',
          mime_type: 'image/png',
          meta: { _type: 'gradio.FileData' },
        }]), { status: 200 });
      }
      if (url.endsWith('/gradio_api/queue/join')) {
        const body = JSON.parse(String(init?.body)) as { data: unknown[] };
        queuedImage = body.data[0];
        return new Response(JSON.stringify({ queue_position: 0 }), { status: 200 });
      }
      if (url.includes('/gradio_api/queue/data?session_hash=')) {
        return new Response(JSON.stringify({
          msg: [{
            msg: 'process_completed',
            output: {
              video: { path: '/tmp/gradio/video.mp4', meta: { _type: 'gradio.FileData' } },
              seed: 7,
            },
          }],
        }), { status: 200 });
      }
      throw new Error('Unexpected WAN network request');
    });
    vi.stubGlobal('fetch', fetchMock);
    const client = new WANClient();

    const output = await client.generateVideo({ base64: pngBase64, origName: '../../input.png', mimeType: 'image/png' });

    expect(output.seed).toBe(7);
    expect(uploadedFile).toBe(true);
    expect(queuedImage).toMatchObject({
      path: '/tmp/gradio/uploaded-image.png',
      meta: { _type: 'gradio.FileData' },
      mime_type: 'image/png',
    });
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      'https://kulkas2pintu-wan777.hf.space/gradio_api/upload',
      'https://kulkas2pintu-wan777.hf.space/gradio_api/queue/join',
      expect.stringContaining('/gradio_api/queue/data?session_hash='),
    ]);
  });

  it('rejects malformed Base64 and multiple image sources before network access', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const client = new WANClient();

    await expect(client.generateVideo({ base64: 'this-is-not-base64' })).rejects.toThrow('IMAGE_BASE64_INVALID');
    await expect(
      client.generateVideo({ path: '/tmp/image.png', url: 'https://kulkas2pintu-wan777.hf.space/image.png' }),
    ).rejects.toThrow('IMAGE_INPUT_SOURCE_REQUIRED');

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a Base64 MIME mismatch before contacting Gradio', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const client = new WANClient();

    await expect(
      client.generateVideo({ base64: pngBase64, mimeType: 'image/jpeg' }),
    ).rejects.toThrow('IMAGE_MIME_MISMATCH');

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects invalid generation parameters before uploading or queueing', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const client = new WANClient();

    await expect(
      client.generateVideo({ path: '/tmp/image.png' }, { steps: Number.NaN }),
    ).rejects.toThrow('WAN_PARAMS_INVALID');

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not queue a request when Gradio returns malformed upload metadata', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify({ path: '/tmp/image.png' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const client = new WANClient();

    await expect(client.generateVideo({ base64: pngBase64 })).rejects.toThrow('UPLOAD_RESPONSE_INVALID');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('/gradio_api/upload');
  });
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

  it('uses a fresh matching Gradio session for each concurrent generation', async () => {
    const joinSessions: string[] = [];
    const pollSessions: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/gradio_api/queue/join')) {
        const body = JSON.parse(String(init?.body)) as { session_hash: string };
        joinSessions.push(body.session_hash);
        return new Response(JSON.stringify({ queue_position: 0 }), { status: 200 });
      }
      if (url.includes('/gradio_api/queue/data?session_hash=')) {
        pollSessions.push(new URL(url).searchParams.get('session_hash') ?? '');
        return new Response(JSON.stringify({
          msg: [{ msg: 'process_completed', output: { video: { path: 'video.mp4', meta: { _type: 'gradio.FileData' } }, seed: 1 } }],
        }), { status: 200 });
      }
      throw new Error('Unexpected WAN network request');
    });
    vi.stubGlobal('fetch', fetchMock);
    const client = new WANClient();

    await Promise.all([
      client.generateVideo({ path: 'first.png' }),
      client.generateVideo({ path: 'second.png' }),
    ]);

    expect(joinSessions).toHaveLength(2);
    expect(new Set(joinSessions).size).toBe(2);
    expect(pollSessions).toHaveLength(2);
    expect(new Set(pollSessions)).toEqual(new Set(joinSessions));
  });

  it('polls frame extraction using the session that joined its queue', async () => {
    let joinedSession = '';
    let polledSession = '';
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/gradio_api/queue/join')) {
        const body = JSON.parse(String(init?.body)) as { session_hash: string };
        joinedSession = body.session_hash;
        return new Response(JSON.stringify({ queue_position: 0 }), { status: 200 });
      }
      if (url.includes('/gradio_api/queue/data?session_hash=')) {
        polledSession = new URL(url).searchParams.get('session_hash') ?? '';
        return new Response(JSON.stringify({
          msg: [{ msg: 'process_completed', output: { path: 'frame.png', meta: { _type: 'gradio.FileData' } } }],
        }), { status: 200 });
      }
      throw new Error('Unexpected WAN network request');
    });
    vi.stubGlobal('fetch', fetchMock);
    const client = new WANClient();

    const frame = await client.extractFrame({
      path: 'video.mp4',
      meta: { _type: 'gradio.FileData' },
    });

    expect(frame.path).toBe('frame.png');
    expect(joinedSession).toMatch(/^[a-f0-9]{32}$/);
    expect(polledSession).toBe(joinedSession);
  });

  it('allows canonical HTTPS URLs on the configured Gradio origin', async () => {
    const client = new WANClient();
    const result = await (client as unknown as {
      prepareImageInput(input: { url: string }): Promise<Record<string, unknown>>;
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
