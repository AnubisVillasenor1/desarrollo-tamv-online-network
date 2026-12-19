/**
 * WAN 2.2 I2V Native Integration Ω
 * state: engine-generated
 * Part of ISABELLA-Q Ω Cognitive Architecture
 *
 * Native integration for Hugging Face Space: kulkas2pintu/wan777
 * Gradio API wrapper for Wan 2.2 14B Image-to-Video with Lightning LoRA
 *
 * Endpoint: https://kulkas2pintu-wan777.hf.space
 * Auth: Bearer HF_TOKEN
 */

import { EventEmitter } from 'node:events';
import { randomBytes, createHash } from 'node:crypto';

export interface WANConfig {
  readonly spaceUrl: string;
  readonly hfToken: string;
  readonly defaultParams: WANGenerateParams;
  readonly timeoutMs: number;
  readonly maxRetries: number;
}

export interface WANGenerateParams {
  readonly prompt: string;
  readonly negativePrompt?: string;
  readonly steps?: number;
  readonly durationSeconds?: number;
  readonly guidanceScale?: number;
  readonly guidanceScale2?: number;
  readonly seed?: number;
  readonly randomizeSeed?: boolean;
  readonly quality?: number;
  readonly scheduler?: WANScheduler;
  readonly flowShift?: number;
  readonly frameMultiplier?: WANFrameMultiplier;
  readonly safeMode?: boolean;
  readonly displayResult?: boolean;
  readonly lastImage?: WANImageInput;
}

export type WANScheduler =
  | 'FlowMatchEulerDiscrete'
  | 'SASolver'
  | 'DEISMultistep'
  | 'DPMSolverMultistepInverse'
  | 'UniPCMultistep'
  | 'DPMSolverMultistep'
  | 'DPMSolverSinglestep';

export type WANFrameMultiplier = '16' | '32' | '64' | '128';

export interface WANImageInput {
  readonly path?: string;
  readonly url?: string;
  readonly base64?: string;
  readonly origName?: string;
  readonly mimeType?: string;
}

export interface WANVideoOutput {
  readonly video: WANFileData;
  readonly subtitles?: WANFileData | null;
  readonly seed: number;
}

export interface WANFileData {
  readonly path: string;
  readonly url?: string | null;
  readonly size?: number | null;
  readonly origName?: string | null;
  readonly mimeType?: string | null;
  readonly isStream?: boolean;
  readonly meta: { _type: 'gradio.FileData' };
}

export interface WANFrameExtractResult {
  readonly path?: string | null;
  readonly url?: string | null;
  readonly size?: number | null;
  readonly origName?: string | null;
  readonly mimeType?: string | null;
  readonly isStream?: boolean;
  readonly meta: { _type: 'gradio.FileData' };
}

export interface WANQueueResponse {
  readonly queue_position: number;
  readonly estimate_time?: number;
}

export interface WANJobStatus {
  readonly status: 'queued' | 'processing' | 'completed' | 'failed';
  readonly position?: number;
  readonly output?: WANVideoOutput;
  readonly error?: string;
  readonly progress?: number;
}

const DEFAULT_CONFIG: WANConfig = {
  spaceUrl: 'https://kulkas2pintu-wan777.hf.space',
  hfToken: process.env.HF_TOKEN || '',
  defaultParams: {
    prompt: 'make this image come alive, cinematic motion, smooth animation',
    negativePrompt:
      '色调艳丽, 过曝, 静态, 细节模糊不清, 字幕, 风格, 作品, 画作, 画面, 静止, 整体发灰, 最差质量, 低质量, JPEG压缩残留, 丑陋的, 残缺的, 多余的手指, 画得不好的手部, 画得不好的脸部, 畸形的, 毁容的, 形态畸形的肢体, 手指融合, 静止不动的画面, 杂乱的背景, 三条腿, 背景人很多, 倒着走',
    steps: 4,
    durationSeconds: 3.5,
    guidanceScale: 1,
    guidanceScale2: 1,
    seed: 42,
    randomizeSeed: true,
    quality: 6,
    scheduler: 'UniPCMultistep',
    flowShift: 3.0,
    frameMultiplier: '16',
    safeMode: true,
    displayResult: true,
  },
  timeoutMs: 300000, // 5 minutes
  maxRetries: 3,
};

const ENDPOINTS = {
  generateVideo: '/generate_video',
  extractFrame: '/extract_frame',
  queueJoin: '/gradio_api/queue/join',
  queueData: '/gradio_api/queue/data',
  upload: '/gradio_api/upload',
};

const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024;
const IMAGE_MIME_EXTENSIONS = Object.freeze({
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
} as const);
type SupportedImageMime = keyof typeof IMAGE_MIME_EXTENSIONS;

function detectImageMime(buffer: Buffer): SupportedImageMime | null {
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) return 'image/png';
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) return 'image/webp';
  return null;
}

function decodeBase64Image(value: string, declaredMime?: string): { buffer: Buffer; mimeType: SupportedImageMime } {
  if (typeof value !== 'string' || value.length === 0) throw new Error('IMAGE_BASE64_EMPTY');
  let encoded = value.trim();
  let dataUriMime: string | undefined;
  if (encoded.startsWith('data:')) {
    const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/u.exec(encoded);
    if (!match) throw new Error('IMAGE_DATA_URI_INVALID');
    dataUriMime = match[1];
    encoded = match[2];
  }
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/u.test(encoded)) {
    throw new Error('IMAGE_BASE64_INVALID');
  }
  const buffer = Buffer.from(encoded, 'base64');
  if (
    buffer.length === 0 ||
    buffer.length > MAX_IMAGE_UPLOAD_BYTES ||
    buffer.toString('base64').replace(/=+$/u, '') !== encoded.replace(/=+$/u, '')
  ) throw new Error('IMAGE_BASE64_INVALID');

  const detectedMime = detectImageMime(buffer);
  if (!detectedMime) throw new Error('IMAGE_CONTENT_TYPE_UNSUPPORTED');
  const expectedMime = declaredMime ?? dataUriMime;
  if (expectedMime && expectedMime !== detectedMime) throw new Error('IMAGE_MIME_MISMATCH');
  return { buffer, mimeType: detectedMime };
}

function safeImageFilename(value: string | undefined, mimeType: SupportedImageMime): string {
  const fallback = `image.${IMAGE_MIME_EXTENSIONS[mimeType]}`;
  const leaf = (value ?? fallback).split(/[\\/]/u).pop() ?? fallback;
  const safe = leaf
    .normalize('NFKC')
    .replace(/[^A-Za-z0-9._-]/gu, '_')
    .replace(/^\.+/u, '')
    .slice(0, 120);
  return safe.length > 0 ? safe : fallback;
}

function isGradioFileData(value: unknown): value is WANFileData {
  if (!value || typeof value !== 'object') return false;
  const file = value as Partial<WANFileData>;
  return typeof file.path === 'string' &&
    file.path.length > 0 &&
    file.path.length <= 4096 &&
    !!file.meta &&
    typeof file.meta === 'object' &&
    file.meta._type === 'gradio.FileData';
}


/**
 * WAN I2V Client - Native Gradio API Integration
 */
export class WANClient extends EventEmitter {
  private config: WANConfig;

  constructor(config: Partial<WANConfig> = {}) {
    super();
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  private generateSessionHash(): string {
    return randomBytes(16).toString('hex');
  }

  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (this.config.hfToken) {
      headers['Authorization'] = `Bearer ${this.config.hfToken}`;
    }
    return headers;
  }

  /**
   * Upload an image file to the Gradio server
   */
  async uploadImage(
    file: Buffer | string,
    filename: string,
    mimeType: string
  ): Promise<WANFileData> {
    let buffer: Buffer;
    let detectedMime: SupportedImageMime;
    if (typeof file === 'string') {
      if (/^[a-z][a-z\d+.-]*:/iu.test(file) && !file.startsWith('data:')) {
        throw new Error('IMAGE_URL_SCHEME_NOT_ALLOWED');
      }
      const decoded = decodeBase64Image(file, mimeType);
      buffer = decoded.buffer;
      detectedMime = decoded.mimeType;
    } else {
      if (!Buffer.isBuffer(file) || file.length === 0 || file.length > MAX_IMAGE_UPLOAD_BYTES) {
        throw new Error('IMAGE_UPLOAD_SIZE_INVALID');
      }
      buffer = file;
      const actualMime = detectImageMime(buffer);
      if (!actualMime) throw new Error('IMAGE_CONTENT_TYPE_UNSUPPORTED');
      if (mimeType !== actualMime) throw new Error('IMAGE_MIME_MISMATCH');
      detectedMime = actualMime;
    }

    if (!Object.hasOwn(IMAGE_MIME_EXTENSIONS, detectedMime)) {
      throw new Error('IMAGE_CONTENT_TYPE_UNSUPPORTED');
    }
    let space: URL;
    try {
      space = new URL(this.config.spaceUrl);
    } catch {
      throw new Error('WAN_SPACE_URL_INVALID');
    }
    if (space.protocol !== 'https:' || space.username || space.password) {
      throw new Error('WAN_SPACE_URL_INVALID');
    }

    const safeFilename = safeImageFilename(filename, detectedMime);
    const formData = new FormData();
    formData.append('files', new Blob([new Uint8Array(buffer)], { type: detectedMime }), safeFilename);

    const response = await fetch(new URL(ENDPOINTS.upload, space).toString(), {
      method: 'POST',
      headers: this.config.hfToken ? { Authorization: `Bearer ${this.config.hfToken}` } : {},
      body: formData,
      signal: AbortSignal.timeout(this.config.timeoutMs),
    });

    if (!response.ok) throw new Error('UPLOAD_FAILED');
    const result: unknown = await response.json().catch(() => null);
    if (!Array.isArray(result) || !isGradioFileData(result[0])) {
      throw new Error('UPLOAD_RESPONSE_INVALID');
    }
    return result[0];
  }

  /**
   * Prepare image input for Gradio API
   */
  private async prepareImageInput(input: WANImageInput): Promise<Record<string, unknown>> {
    if (!input || typeof input !== 'object') throw new Error('IMAGE_INPUT_INVALID');
    const sourceCount = [input.path, input.url, input.base64]
      .filter((value) => value !== undefined && value !== null).length;
    if (sourceCount !== 1) throw new Error('IMAGE_INPUT_SOURCE_REQUIRED');
    if (input.mimeType !== undefined && !Object.hasOwn(IMAGE_MIME_EXTENSIONS, input.mimeType)) {
      throw new Error('IMAGE_CONTENT_TYPE_UNSUPPORTED');
    }

    const result: Record<string, unknown> = {
      meta: { _type: 'gradio.FileData' },
      is_stream: false,
    };

    if (input.path !== undefined) {
      if (typeof input.path !== 'string') throw new Error('IMAGE_PATH_INVALID');
      const path = input.path.trim();
      if (
        path.length === 0 ||
        path.length > 4096 ||
        /[\u0000-\u001f\u007f]/u.test(path) ||
        /^[a-z][a-z\d+.-]*:/iu.test(path) ||
        path.split(/[\\/]/u).includes('..')
      ) throw new Error('IMAGE_PATH_INVALID');
      result.path = path;
    } else if (input.url !== undefined) {
      if (typeof input.url !== 'string') throw new Error('IMAGE_URL_INVALID');
      let space: URL;
      let image: URL;
      try {
        space = new URL(this.config.spaceUrl);
        image = new URL(input.url);
      } catch {
        throw new Error('IMAGE_URL_INVALID');
      }

      if (space.protocol !== 'https:' || space.username || space.password) {
        throw new Error('WAN_SPACE_URL_INVALID');
      }
      if (image.protocol !== 'https:') throw new Error('IMAGE_URL_SCHEME_NOT_ALLOWED');
      if (image.username || image.password || image.origin !== space.origin) {
        throw new Error('IMAGE_URL_ORIGIN_NOT_ALLOWED');
      }
      result.url = image.toString();
    } else {
      if (typeof input.base64 !== 'string') throw new Error('IMAGE_BASE64_EMPTY');
      const decoded = decodeBase64Image(input.base64, input.mimeType);
      const filename = safeImageFilename(input.origName, decoded.mimeType);
      const uploaded = await this.uploadImage(decoded.buffer, filename, decoded.mimeType);
      result.path = uploaded.path;
      result.orig_name = uploaded.origName ?? filename;
      result.mime_type = uploaded.mimeType ?? decoded.mimeType;
    }

    if (input.base64 === undefined && input.origName !== undefined) {
      result.orig_name = safeImageFilename(input.origName, (input.mimeType ?? 'image/png') as SupportedImageMime);
    }
    if (input.mimeType !== undefined && input.base64 === undefined) {
      result.mime_type = input.mimeType;
    }
    return result;
  }

  /**
   * Generate video from image (main I2V function)
   */
  async generateVideo(
    inputImage: WANImageInput,
    params: Partial<WANGenerateParams> = {}
  ): Promise<WANVideoOutput> {
    const mergedParams = { ...this.config.defaultParams, ...params };
    const validation = this.validateParams(mergedParams);
    if (!validation.valid) throw new Error(`WAN_PARAMS_INVALID: ${validation.errors.join('; ')}`);

    // Resolve image sources before queue admission. Base64 payloads are uploaded
    // through the Gradio upload endpoint and converted into verified FileData.
    const primaryImage = await this.prepareImageInput(inputImage);
    const lastImage = params.lastImage ? await this.prepareImageInput(params.lastImage) : null;
    const payload = [
      primaryImage,
      lastImage,
      mergedParams.prompt,
      mergedParams.steps,
      mergedParams.negativePrompt,
      mergedParams.durationSeconds,
      mergedParams.guidanceScale,
      mergedParams.guidanceScale2,
      mergedParams.seed,
      mergedParams.randomizeSeed,
      mergedParams.quality,
      mergedParams.scheduler,
      mergedParams.flowShift,
      mergedParams.frameMultiplier,
      mergedParams.displayResult,
      mergedParams.safeMode,
    ];

    // Every operation receives an isolated Gradio session to prevent concurrent
    // generation requests from consuming each other's queue events.
    const sessionHash = this.generateSessionHash();
    const joinResponse = await this.joinQueue(payload, sessionHash);

    // Wait for completion on the same session that was admitted to the queue.
    return this.waitForCompletion(joinResponse, sessionHash);
  }

  private async joinQueue(data: unknown[], sessionHash: string): Promise<WANQueueResponse> {
    const response = await fetch(`${this.config.spaceUrl}${ENDPOINTS.queueJoin}`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({
        data,
        fn_index: 0, // generate_video endpoint index
        session_hash: sessionHash,
      }),
    });

    if (!response.ok) {
      throw new Error(`QUEUE_JOIN_FAILED: ${response.statusText}`);
    }

    return response.json();
  }

  private async waitForCompletion(joinResponse: WANQueueResponse, sessionHash: string): Promise<WANVideoOutput> {
    const startTime = Date.now();
    let lastPosition = joinResponse.queue_position;

    while (Date.now() - startTime < this.config.timeoutMs) {
      const status = await this.checkStatus(sessionHash);

      if (status.status === 'completed' && status.output) {
        this.emit('generation:completed', status.output);
        return status.output;
      }

      if (status.status === 'failed') {
        throw new Error(`GENERATION_FAILED: ${status.error}`);
      }

      if (status.position !== undefined && status.position !== lastPosition) {
        lastPosition = status.position;
        this.emit('generation:progress', { position: status.position, progress: status.progress });
      }

      // Wait before polling
      const queuePosition = Number.isSafeInteger(status.position) ? Math.max(0, status.position as number) : 0;
      await this.sleep(Math.min(2000 + queuePosition * 100, 10000));
    }

    throw new Error('GENERATION_TIMEOUT');
  }

  private async checkStatus(sessionHash: string): Promise<WANJobStatus> {
    const response = await fetch(
      `${this.config.spaceUrl}${ENDPOINTS.queueData}?session_hash=${encodeURIComponent(sessionHash)}`,
      { headers: this.getHeaders() }
    );

    if (!response.ok) {
      throw new Error(`STATUS_CHECK_FAILED: ${response.statusText}`);
    }

    const data = await response.json();

    if (!data.msg || data.msg.length === 0) {
      return { status: 'queued', position: 0 };
    }

    const msg = data.msg[0];

    if (msg.msg === 'process_completed') {
      return {
        status: 'completed',
        output: msg.output as WANVideoOutput,
      };
    }

    if (msg.msg === 'process_error') {
      return {
        status: 'failed',
        error: msg.output?.error || 'Unknown error',
      };
    }

    return {
      status: 'processing',
      position: msg.msg === 'queue_full' ? data.msg[1]?.position : 0,
      progress: msg.msg === 'progress' ? msg.output?.progress : undefined,
    };
  }

  /**
   * Extract a frame from generated video
   */
  async extractFrame(
    videoPath: WANFileData,
    timestamp: number = 0
  ): Promise<WANFrameExtractResult> {
    const payload = [{ video: videoPath, subtitles: null }, timestamp];

    const sessionHash = this.generateSessionHash();
    const joinResponse = await this.joinQueueWithFnIndex(payload, 1, sessionHash); // extract_frame is fn_index 1
    return this.waitForFrameExtraction(joinResponse, sessionHash);
  }

  private async joinQueueWithFnIndex(data: unknown[], fnIndex: number, sessionHash: string): Promise<WANQueueResponse> {
    const response = await fetch(`${this.config.spaceUrl}${ENDPOINTS.queueJoin}`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({
        data,
        fn_index: fnIndex,
        session_hash: sessionHash,
      }),
    });

    if (!response.ok) {
      throw new Error(`QUEUE_JOIN_FAILED: ${response.statusText}`);
    }

    return response.json();
  }

  private async waitForFrameExtraction(
    _joinResponse: WANQueueResponse,
    sessionHash: string,
  ): Promise<WANFrameExtractResult> {
    const startTime = Date.now();

    while (Date.now() - startTime < this.config.timeoutMs) {
      const response = await fetch(
        `${this.config.spaceUrl}${ENDPOINTS.queueData}?session_hash=${encodeURIComponent(sessionHash)}`,
        { headers: this.getHeaders() }
      );

      if (!response.ok) {
        throw new Error(`STATUS_CHECK_FAILED: ${response.statusText}`);
      }

      const data = await response.json();

      if (data.msg && data.msg.length > 0) {
        const msg = data.msg[0];
        if (msg.msg === 'process_completed') {
          return msg.output as WANFrameExtractResult;
        }
        if (msg.msg === 'process_error') {
          throw new Error(`FRAME_EXTRACTION_FAILED: ${msg.output?.error}`);
        }
      }

      await this.sleep(1000);
    }

    throw new Error('FRAME_EXTRACTION_TIMEOUT');
  }

  /**
   * Get available schedulers
   */
  getSchedulers(): WANScheduler[] {
    return [
      'FlowMatchEulerDiscrete',
      'SASolver',
      'DEISMultistep',
      'DPMSolverMultistepInverse',
      'UniPCMultistep',
      'DPMSolverMultistep',
      'DPMSolverSinglestep',
    ];
  }

  /**
   * Get available frame multipliers
   */
  getFrameMultipliers(): WANFrameMultiplier[] {
    return ['16', '32', '64', '128'];
  }

  /**
   * Validate generation parameters
   */
  validateParams(params: Partial<WANGenerateParams>): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    const finiteRange = (value: unknown, min: number, max: number, integer = false): boolean =>
      typeof value === 'number' &&
      Number.isFinite(value) &&
      value >= min &&
      value <= max &&
      (!integer || Number.isInteger(value));

    if (typeof params.prompt !== 'string' || params.prompt.trim().length === 0 || params.prompt.length > 8000) {
      errors.push('prompt must contain 1..8000 characters');
    }
    if (params.negativePrompt !== undefined &&
        (typeof params.negativePrompt !== 'string' || params.negativePrompt.length > 8000)) {
      errors.push('negativePrompt must be a string of at most 8000 characters');
    }
    if (params.steps !== undefined && !finiteRange(params.steps, 1, 30, true)) {
      errors.push('steps must be an integer between 1 and 30');
    }
    if (params.durationSeconds !== undefined && !finiteRange(params.durationSeconds, 0.5, 10)) {
      errors.push('durationSeconds must be between 0.5 and 10');
    }
    if (params.guidanceScale !== undefined && !finiteRange(params.guidanceScale, 0, 10)) {
      errors.push('guidanceScale must be between 0 and 10');
    }
    if (params.guidanceScale2 !== undefined && !finiteRange(params.guidanceScale2, 0, 10)) {
      errors.push('guidanceScale2 must be between 0 and 10');
    }
    if (params.seed !== undefined && !finiteRange(params.seed, 0, 2147483647, true)) {
      errors.push('seed must be an integer between 0 and 2147483647');
    }
    if (params.quality !== undefined && !finiteRange(params.quality, 1, 10, true)) {
      errors.push('quality must be an integer between 1 and 10');
    }
    if (params.flowShift !== undefined && !finiteRange(params.flowShift, 0.5, 15)) {
      errors.push('flowShift must be between 0.5 and 15');
    }
    if (params.frameMultiplier !== undefined &&
        !(['16', '32', '64', '128'] as const).includes(params.frameMultiplier)) {
      errors.push('frameMultiplier must be one of: 16, 32, 64, 128');
    }
    if (params.scheduler !== undefined && !this.getSchedulers().includes(params.scheduler)) {
      errors.push(`scheduler must be one of: ${this.getSchedulers().join(', ')}`);
    }
    for (const key of ['randomizeSeed', 'safeMode', 'displayResult'] as const) {
      if (params[key] !== undefined && typeof params[key] !== 'boolean') {
        errors.push(`${key} must be a boolean`);
      }
    }
    return { valid: errors.length === 0, errors };
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<{ healthy: boolean; latencyMs: number }> {
    const start = Date.now();
    try {
      const response = await fetch(`${this.config.spaceUrl}/config`, {
        method: 'GET',
        headers: this.getHeaders(),
      });
      return { healthy: response.ok, latencyMs: Date.now() - start };
    } catch {
      return { healthy: false, latencyMs: Date.now() - start };
    }
  }
}

/**
 * Isabella Cognitive Tool Wrapper
 * Exposes WAN I2V as a cognitive tool for the MoE router
 */
export class WANTool extends EventEmitter {
  private client: WANClient;
  private toolId = 'multimodal.wan.i2v';

  constructor(config?: Partial<WANConfig>) {
    super();
    this.client = new WANClient(config);
  }

  getToolDefinition() {
    return {
      id: this.toolId,
      name: 'WAN 2.2 I2V',
      description:
        'Generate video animations from static images using Wan 2.2 14B Image-to-Video model with Lightning LoRA',
      category: 'multimodal',
      subcategory: 'video-generation',
      capabilities: ['image-to-video', 'animation', 'cinematic-motion', 'frame-extraction'],
      inputSchema: {
        type: 'object',
        required: ['inputImage'],
        properties: {
          inputImage: {
            type: 'object',
            description: 'Input image (URL, base64, or file path)',
            properties: {
              url: { type: 'string', format: 'uri' },
              base64: { type: 'string' },
              path: { type: 'string' },
              origName: { type: 'string' },
              mimeType: { type: 'string' },
            },
          },
          prompt: { type: 'string', description: 'Animation prompt' },
          negativePrompt: { type: 'string', description: 'Negative prompt' },
          steps: { type: 'integer', minimum: 1, maximum: 30, default: 4 },
          durationSeconds: { type: 'number', minimum: 0.5, maximum: 10, default: 3.5 },
          guidanceScale: { type: 'number', minimum: 0, maximum: 10, default: 1 },
          guidanceScale2: { type: 'number', minimum: 0, maximum: 10, default: 1 },
          seed: { type: 'integer', minimum: 0, maximum: 2147483647, default: 42 },
          randomizeSeed: { type: 'boolean', default: true },
          quality: { type: 'integer', minimum: 1, maximum: 10, default: 6 },
          scheduler: {
            type: 'string',
            enum: this.client.getSchedulers(),
            default: 'UniPCMultistep',
          },
          flowShift: { type: 'number', minimum: 0.5, maximum: 15, default: 3.0 },
          frameMultiplier: {
            type: 'string',
            enum: this.client.getFrameMultipliers(),
            default: '16',
          },
          safeMode: { type: 'boolean', default: true },
          lastImage: { type: 'object', description: 'Optional end frame image' },
        },
      },
      outputSchema: {
        type: 'object',
        properties: {
          video: {
            type: 'object',
            properties: {
              path: { type: 'string' },
              url: { type: 'string' },
              size: { type: 'integer' },
              origName: { type: 'string' },
              mimeType: { type: 'string' },
            },
          },
          subtitles: { type: ['object', 'null'] },
          seed: { type: 'integer' },
        },
      },
      costEstimate: { compute: 'high', latency: 'medium', credits: 'variable' },
      requirements: { gpu: true, memory: '16GB+' },
    };
  }

  async execute(params: {
    inputImage: WANImageInput;
    lastImage?: WANImageInput;
    [key: string]: unknown;
  }): Promise<WANVideoOutput> {
    const { inputImage, lastImage, ...generationParams } = params;

    this.emit('tool:started', { toolId: this.toolId, params: generationParams });

    try {
      const result = await this.client.generateVideo(inputImage, {
        ...generationParams,
        lastImage,
      } as WANGenerateParams);

      this.emit('tool:completed', { toolId: this.toolId, result });
      return result;
    } catch (error) {
      this.emit('tool:failed', { toolId: this.toolId, error: String(error) });
      throw error;
    }
  }

  async extractFrame(video: WANFileData, timestamp: number): Promise<WANFrameExtractResult> {
    return this.client.extractFrame(video, timestamp);
  }

  getClient(): WANClient {
    return this.client;
  }
}

/**
 * Factory function for easy integration
 */
export function createWANIntegration(hfToken?: string): WANTool {
  return new WANTool({
    hfToken: hfToken || process.env.HF_TOKEN,
  });
}

// Default export
export const defaultWANTool = createWANIntegration();
