import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as yaml from 'js-yaml';

interface LowResourceService {
  mem_limit?: string;
  cpus?: string;
  pids_limit?: string | number;
  environment?: Record<string, string>;
}

interface LowResourceCompose {
  services: Record<string, LowResourceService>;
}

const compose = yaml.load(
  readFileSync(join(__dirname, '../../../docker-compose.low-resource.yml'), 'utf8'),
) as LowResourceCompose;
const api = compose.services['openwa-api'];
if (!api) throw new Error('low-resource override must contain openwa-api');
const env = api.environment ?? {};

describe('low-resource Compose override', () => {
  it('overrides only the API and leaves the normal datastores optional', () => {
    expect(Object.keys(compose.services)).toEqual(['openwa-api']);
  });

  it('sets independent resource ceilings instead of inheriting the 2 GiB default', () => {
    expect(api.mem_limit).toBe('${LOW_RESOURCE_MEM_LIMIT:-1536m}');
    expect(api.cpus).toBe('${LOW_RESOURCE_CPUS:-1}');
    expect(api.pids_limit).toBe('${LOW_RESOURCE_PIDS_LIMIT:-512}');
  });

  it('uses a browser-free engine and embedded single-node services', () => {
    expect(env).toMatchObject({
      ENGINE_TYPE: 'baileys',
      DATABASE_TYPE: 'sqlite',
      MAIN_DATABASE_TYPE: 'sqlite',
      STORAGE_TYPE: 'local',
      POSTGRES_BUILTIN: 'false',
      REDIS_BUILTIN: 'false',
      MINIO_BUILTIN: 'false',
      REDIS_ENABLED: 'false',
      QUEUE_ENABLED: 'false',
      CACHE_ENABLED: 'false',
      MCP_ENABLED: 'false',
      SEARCH_ENABLED: 'false',
      SEARCH_PROVIDER: 'auto',
      SEARCH_CONTAINS_ENABLED: 'false',
      MEDIA_CONVERSION_ENABLED: 'false',
      CHAT_MEDIA_ARCHIVE_ENABLED: 'false',
      MESSAGE_INLINE_MEDIA: 'inline',
    });
  });

  it('bounds sessions, media, bulk sends, and webhook work', () => {
    expect(env).toMatchObject({
      MAX_CONCURRENT_SESSIONS: '2',
      INBOUND_MEDIA_CONCURRENCY: '1',
      INBOUND_MEDIA_GLOBAL_CONCURRENCY: '1',
      BULK_MAX_CONCURRENT_BATCHES: '2',
      WEBHOOK_DISPATCH_CONCURRENCY: '2',
      WEBHOOK_DISPATCH_MAX_QUEUED: '100',
      WEBHOOK_MAX_PER_SESSION: '4',
    });
    expect(Number(env.MEDIA_DOWNLOAD_MAX_BYTES)).toBeLessThanOrEqual(10 * 1024 * 1024);
    expect(Number(env.WEBHOOK_MAX_PAYLOAD_BYTES)).toBeLessThanOrEqual(1024 * 1024);
  });

  it('does not silently choose message deletion or a broad network allowlist', () => {
    expect(env.MESSAGE_RETENTION_DAYS).toBeUndefined();
    expect(env.BAILEYS_MESSAGE_STORE_LIMIT).toBeUndefined();
    expect(env.SSRF_ALLOWED_HOSTS).toBeUndefined();
    expect(env.API_MASTER_KEY).toBeUndefined();
  });
});
