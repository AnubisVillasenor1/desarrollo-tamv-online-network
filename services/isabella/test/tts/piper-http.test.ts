import { describe, expect, it } from 'vitest';
import {
  isWavBuffer,
  piperConfigFromEnv,
  synthesizeWithPiper,
  PIPER_MAX_AUDIO_BYTES,
} from '../../src/tts/piper-http';

function wav(size = 64): Uint8Array {
  const out = new Uint8Array(size);
  out.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  out.set([0x57, 0x41, 0x56, 0x45], 8); // WAVE
  return out;
}

function fakeFetch(body: Uint8Array | string, init: { ok?: boolean } = {}): typeof fetch {
  return (async () =>
    new Response(body as BodyInit, {
      status: init.ok === false ? 500 : 200,
    })) as unknown as typeof fetch;
}

describe('piperConfigFromEnv', () => {
  it('returns null when PIPER_TTS_URL is absent', () => {
    expect(piperConfigFromEnv({})).toBeNull();
  });

  it('rejects non-http schemes and malformed URLs', () => {
    expect(piperConfigFromEnv({ PIPER_TTS_URL: 'ftp://x' })).toBeNull();
    expect(piperConfigFromEnv({ PIPER_TTS_URL: 'not a url' })).toBeNull();
  });

  it('refuses cleartext to a remote host in production', () => {
    expect(
      piperConfigFromEnv({ PIPER_TTS_URL: 'http://tts.example.com', NODE_ENV: 'production' })
    ).toBeNull();
  });

  it('accepts localhost over http in production and strips trailing slashes', () => {
    expect(
      piperConfigFromEnv({ PIPER_TTS_URL: 'http://127.0.0.1:5000/', NODE_ENV: 'production' })
    ).toEqual({ baseUrl: 'http://127.0.0.1:5000' });
  });
});

describe('isWavBuffer', () => {
  it('accepts a RIFF/WAVE container', () => {
    expect(isWavBuffer(wav())).toBe(true);
  });

  it('rejects other containers and buffers shorter than a WAV header', () => {
    expect(isWavBuffer(new TextEncoder().encode('{"error":"x"}' + ' '.repeat(40)))).toBe(false);
    expect(isWavBuffer(wav(20))).toBe(false);
  });
});

describe('synthesizeWithPiper', () => {
  const config = { baseUrl: 'http://127.0.0.1:5000' };

  it('returns a WAV data URL for a valid response', async () => {
    const audio = await synthesizeWithPiper(config, 'Hola', { fetchImpl: fakeFetch(wav(64)) });
    expect(audio).not.toBeNull();
    expect(audio?.mimeType).toBe('audio/wav');
    expect(audio?.bytes).toBe(64);
    expect(audio?.dataUrl.startsWith('data:audio/wav;base64,')).toBe(true);
  });

  it('returns null for empty text without calling the server', async () => {
    let called = false;
    const fetchImpl = (async () => {
      called = true;
      return new Response(wav() as BodyInit);
    }) as unknown as typeof fetch;
    expect(await synthesizeWithPiper(config, '   ', { fetchImpl })).toBeNull();
    expect(called).toBe(false);
  });

  it('fails closed on HTTP errors, non-WAV bodies and oversized audio', async () => {
    expect(await synthesizeWithPiper(config, 'Hola', { fetchImpl: fakeFetch(wav(), { ok: false }) })).toBeNull();
    expect(await synthesizeWithPiper(config, 'Hola', { fetchImpl: fakeFetch('plain text body padding padding padding padding padding') })).toBeNull();
    const huge = new Uint8Array(PIPER_MAX_AUDIO_BYTES + 1);
    huge.set([0x52, 0x49, 0x46, 0x46], 0);
    huge.set([0x57, 0x41, 0x56, 0x45], 8);
    expect(await synthesizeWithPiper(config, 'Hola', { fetchImpl: fakeFetch(huge) })).toBeNull();
  });

  it('fails closed when the transport throws', async () => {
    const fetchImpl = (async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    expect(await synthesizeWithPiper(config, 'Hola', { fetchImpl })).toBeNull();
  });
});
