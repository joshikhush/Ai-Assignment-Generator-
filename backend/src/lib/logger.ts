// Verbose logs (request lines, job payloads, raw AI output) only outside production.
const isDev = process.env.NODE_ENV !== 'production';

export const debugLog = (...args: unknown[]) => {
  if (isDev) console.log(...args);
};
