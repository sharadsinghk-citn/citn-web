import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Capability, ChatScoped, HeaderAuthOnly, RequireRole } from '../auth/decorators/auth.decorators';
import { ApiKeyCapability } from '../auth/api-key-permissions';
import { ApiKeyRole } from '../auth/entities/api-key.entity';
import { SessionStatus } from '../session/entities/session.entity';
import { SessionService } from '../session/session.service';
import { MessageService } from './message.service';
import { SendTextMessageDto } from './dto';
import { IdempotentSend } from './idempotency/idempotent-send.decorator';
import { CitnWebSessionGuard, type CitnWebRequest } from './citn-web-session.guard';

/**
 * Read-only compatibility surface for citn-web's existing OpenWA provider. These are not public
 * health routes: HeaderAuthOnly and the session guard require the generated, single-session key.
 */
@ApiTags('citn-web compatibility')
@Controller('citn-web')
@HeaderAuthOnly()
@UseGuards(CitnWebSessionGuard)
export class CitnWebCompatibilityController {
  constructor(
    private readonly messages: MessageService,
    private readonly sessions: SessionService,
  ) {}

  private legacyHealth(session: NonNullable<CitnWebRequest['citnWebSession']>) {
    const ready = session.status === SessionStatus.READY && this.sessions.engineLoaded(session);
    const state = ready ? 'CONNECTED' : session.status.toUpperCase();
    return {
      connected: ready,
      session: {
        id: session.id,
        name: session.name,
        ready,
        state,
        status: session.status,
      },
      // The v4 fallback reads response; the v5 probe reads connected/session. Supplying both lets
      // either provider path report the same state without another request.
      response: state,
      qr:
        session.status === SessionStatus.QR_READY || (session.status === SessionStatus.INITIALIZING && !session.phone),
    };
  }

  @Capability(ApiKeyCapability.SESSIONS_READ)
  @Get('health')
  @ApiOperation({ summary: 'Legacy citn-web session health probe' })
  health(@Req() request: CitnWebRequest) {
    return this.legacyHealth(request.citnWebSession!);
  }

  @Capability(ApiKeyCapability.SESSIONS_READ)
  @Post('connection-state')
  @ApiOperation({ summary: 'Legacy citn-web connection-state probe' })
  connectionState(@Req() request: CitnWebRequest) {
    return this.legacyHealth(request.citnWebSession!);
  }

  @Capability(ApiKeyCapability.MESSAGES_SEND)
  @ChatScoped('fenced')
  @Post('send-text')
  @IdempotentSend()
  @RequireRole(ApiKeyRole.OPERATOR)
  @ApiOperation({ summary: 'Legacy citn-web Easy API text send' })
  async sendLegacyText(@Req() request: CitnWebRequest, @Body() dto: SendTextMessageDto) {
    const result = await this.messages.sendText(request.citnWebSession!.id, dto);
    // citn-web accepts data/response/id in its provider response parser. Keep the current OpenWA
    // fields too, so callers can inspect the accepted message id and timestamp without another read.
    return {
      success: true,
      data: result.messageId,
      response: result.messageId,
      messageId: result.messageId,
      timestamp: result.timestamp,
    };
  }
}
