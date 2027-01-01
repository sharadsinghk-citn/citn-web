export interface CitnWebEnvInput {
  baseUrl: string;
  sessionId: string;
  sessionName: string;
  apiKey: string;
}

/**
 * OpenWA's HTTP API is mounted below `/api`, while clients configure the origin (or a reverse-proxy
 * path) without that suffix. Accept either form in the setup form so a pasted dashboard URL does not
 * produce a second `/api`.
 */
export function normalizeCitnWebBaseUrl(value: string): string {
  const input = value.trim();
  if (!input || /[\r\n]/.test(input)) throw new Error('OpenWA URL is required');
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new Error('OpenWA URL must be an absolute http(s) URL');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('OpenWA URL must use http or https');
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new Error('OpenWA URL must not contain credentials, a query, or a fragment');
  }
  const path = url.pathname.replace(/\/+$/, '').replace(/\/api$/, '');
  return `${url.origin}${path}`;
}

function envValue(value: string, label: string): string {
  const trimmed = value.trim();
  if (!trimmed || /[\r\n]/.test(trimmed)) throw new Error(`${label} is required`);
  return trimmed;
}

/** The server-only values to paste into citn-web's backend/.env. */
export function citnWebEnv(input: CitnWebEnvInput): string {
  return [
    'OPENWA_ENABLED=true',
    `OPENWA_BASE_URL=${normalizeCitnWebBaseUrl(input.baseUrl)}`,
    `OPENWA_API_KEY=${envValue(input.apiKey, 'API key')}`,
    `OPENWA_SESSION_ID=${envValue(input.sessionId, 'Session ID')}`,
    // citn-web's existing provider reads SESSION_NAME; the official SDK uses SESSION_ID. Keeping
    // both makes the snippet usable by either adapter without storing the key in browser storage.
    `OPENWA_SESSION_NAME=${envValue(input.sessionName, 'Session name')}`,
    'OPENWA_TIMEOUT_MS=20000',
  ].join('\n');
}

/** API-key names are capped at 100 characters by the gateway. */
export function citnWebKeyName(sessionName: string): string {
  return `citn-web-${sessionName}`.slice(0, 100);
}
