export const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
