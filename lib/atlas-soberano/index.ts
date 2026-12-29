// Punto de entrada neutral para cliente y servidor. El kernel (node:crypto, fs)
// se importa explícitamente desde './kernel.ts' para no arrastrarlo al bundle web.
export * from './governance.ts';
export * from './summary.ts';
export type * from './types.ts';
