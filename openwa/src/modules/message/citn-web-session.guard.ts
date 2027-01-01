import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { ApiKey } from '../auth/entities/api-key.entity';
import { Session } from '../session/entities/session.entity';
import { SessionService } from '../session/session.service';

export interface CitnWebRequest extends Request {
  apiKey?: ApiKey;
  citnWebSession?: Session;
}

/**
 * Resolve the one session owned by the caller's scoped key. The global ApiKeyGuard has already
 * authenticated the key and attached it to the request; this guard adds the session dimension that
 * legacy citn-web URLs do not carry in their path. It fails closed for unscoped or multi-session
 * keys instead of guessing which WhatsApp account should receive a message.
 */
@Injectable()
export class CitnWebSessionGuard implements CanActivate {
  constructor(private readonly sessions: SessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<CitnWebRequest>();
    const allowed = request.apiKey?.allowedSessions;
    if (!allowed?.length) {
      throw new ForbiddenException('citn-web compatibility requires an API key scoped to one session');
    }
    if (allowed.length !== 1) {
      throw new ForbiddenException('citn-web compatibility requires an API key scoped to exactly one session');
    }
    const session = await this.sessions.findOne(allowed[0]);
    // SendIdempotencyInterceptor and SessionProxyInterceptor both read this route param. Setting it
    // here (after the global auth guard, before either interceptor) keeps retries and HA forwarding
    // on the same session without changing the public legacy URL.
    request.params.sessionId = session.id;
    request.citnWebSession = session;
    return true;
  }
}
