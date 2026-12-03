// Абсолютна адреса сайту: месенджери приймають лише абсолютні URL в og:image.
export const requestBaseUrl = (req, configuredBaseUrl = '') =>
  configuredBaseUrl || `${req.protocol}://${req.get('host')}`;

export const isLocalHost = (host = '') =>
  /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0|\[?::1\]?$)/i.test(host) ||
  host.endsWith('.local');
