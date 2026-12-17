// FRONTEND_URL can be a comma-separated list. If unset, any origin is allowed
// (keeps existing deployments working until the env var is added).
const list = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

export const allowedOrigins: string[] | '*' = list.length ? list : '*';
