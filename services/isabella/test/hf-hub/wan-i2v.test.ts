import { describe, expect, it } from 'vitest';
import { WANClient } from '../../src/multimodal/wan/wan-i2v';

describe('WAN image URL uploads', () => {
  it('rejects URLs outside the configured Gradio origin before fetching', async () => {
    const client = new WANClient();

    await expect(
      client.uploadImage('http://169.254.169.254/latest/meta-data/', 'image.png', 'image/png')
    ).rejects.toThrow('IMAGE_URL_ORIGIN_NOT_ALLOWED');
  });
});
