import { BadRequestException } from '@nestjs/common';
import type { Request } from 'express';
import { presentedApiKey } from './security/bearer-token';

/**
 * citn-web's current provider still speaks the old Easy API shape. These aliases are deliberately
 * credential-only: an ordinary unauthenticated GET /health keeps the dashboard/SPA behaviour, while
 * a server-to-server request carrying an API key is routed through the normal Nest auth guard.
 */
type LegacyKind = 'health' | 'send';
const legacyRequests = new WeakMap<Request, LegacyKind>();

const LEGACY_ROUTES: ReadonlyArray<readonly [string, string, string, LegacyKind]> = [
  ['GET', '/health', '/api/citn-web/health', 'health'],
  ['POST', '/getConnectionState', '/api/citn-web/connection-state', 'health'],
  ['POST', '/api/getConnectionState', '/api/citn-web/connection-state', 'health'],
  ['POST', '/sendText', '/api/citn-web/send-text', 'send'],
  ['POST', '/api/sendText', '/api/citn-web/send-text', 'send'],
  ['POST', '/api/messages/sendText', '/api/citn-web/send-text', 'send'],
];

function querySuffix(url: string): string {
  const index = url.indexOf('?');
  return index < 0 ? '' : url.slice(index);
}

/** Rewrite only the legacy URL shapes citn-web actually calls, preserving its query string. */
export function rewriteCitnWebLegacyRequest(req: Request): void {
  const method = req.method.toUpperCase();
  const path = req.url.split('?', 1)[0].toLowerCase();
  const route = LEGACY_ROUTES.find(([verb, candidate]) => verb === method && candidate.toLowerCase() === path);
  // Do not turn an unauthenticated browser navigation into an API request. citn-web sends X-API-Key
  // (and also Authorization), so its health and fallback probes take this branch.
  if (!route || presentedApiKey(req.headers) === undefined) return;
  const [, , target, kind] = route;
  req.url = `${target}${querySuffix(req.url)}`;
  legacyRequests.set(req, kind);
  const legacyKey = req.headers['x-idempotency-key'];
  // citn-web sends X-Idempotency-Key: "" when no key was supplied. An empty legacy header means
  // "not keyed", not an invalid Idempotency-Key; leave it absent so ordinary sends are not refused.
  if (legacyKey && req.headers['idempotency-key'] === undefined) {
    req.headers['idempotency-key'] = legacyKey;
  }
}

function plainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function sameOrMissing(left: unknown, right: unknown): boolean {
  return left === undefined || right === undefined || left === right;
}

/**
 * After the normal JSON parser and before Nest guards/pipes, translate the old Easy API body to the
 * existing SendTextMessageDto shape. The global chat fence can then read chatId exactly as it does
 * for the current send route; no second authorization implementation is needed.
 */
export function canonicalizeCitnWebLegacyRequest(req: Request): void {
  if (legacyRequests.get(req) !== 'send' || !plainObject(req.body)) return;
  const body = req.body;
  const args = plainObject(body.args) ? body.args : undefined;
  const chatId = body.chatId ?? body.to ?? args?.to;
  const text = body.text ?? body.content ?? args?.content;
  if (
    !sameOrMissing(body.chatId, body.to) ||
    !sameOrMissing(body.chatId, args?.to) ||
    !sameOrMissing(body.to, args?.to) ||
    !sameOrMissing(body.text, body.content) ||
    !sameOrMissing(body.text, args?.content) ||
    !sameOrMissing(body.content, args?.content)
  ) {
    throw new BadRequestException('Conflicting legacy chatId/to or text/content values');
  }
  if (chatId === undefined || text === undefined) return;

  const canonical: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (key !== 'to' && key !== 'content' && key !== 'args') canonical[key] = value;
  }
  canonical.chatId = chatId;
  canonical.text = text;
  req.body = canonical;
}
