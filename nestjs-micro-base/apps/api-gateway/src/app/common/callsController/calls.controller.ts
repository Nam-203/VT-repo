import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { firstValueFrom } from 'rxjs';
import { ClientService, CurrentUser, Public } from '@libs/common';
import { CALL_PATTERNS } from '@libs/contracts';

type RawBodyRequest = Request & { rawBody?: Buffer };

@Controller()
@ApiTags('calls')
@ApiBearerAuth()
export class CallsController {
  constructor(private readonly clientService: ClientService) {}

  @Post('calls')
  @ApiOperation({ summary: 'Initiate an audio or video call in a conversation' })
  startCall(
    @CurrentUser('userId') callerId: string,
    @Body() body: { conversationId: string; callType?: 'AUDIO' | 'VIDEO' }
  ) {
    if (!body?.conversationId) {
      throw new BadRequestException('conversationId is required');
    }
    return firstValueFrom(
      this.clientService.realtimeClient.send(CALL_PATTERNS.START, {
        conversationId: body.conversationId,
        callerId,
        callType: body.callType ?? 'VIDEO',
      })
    );
  }

  @Get('calls/history')
  @ApiOperation({ summary: 'Get recent call history for current user' })
  history(@CurrentUser('userId') userId: string) {
    return firstValueFrom(
      this.clientService.realtimeClient.send(CALL_PATTERNS.HISTORY, { userId })
    );
  }

  @Post('calls/:id/accept')
  @ApiOperation({ summary: 'Accept an incoming call and receive a short-lived LiveKit token' })
  accept(
    @Param('id', ParseUUIDPipe) callId: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.realtimeClient.send(CALL_PATTERNS.ACCEPT, {
        callId,
        userId,
      })
    );
  }

  @Post('calls/:id/reject')
  @ApiOperation({ summary: 'Reject an incoming call' })
  reject(
    @Param('id', ParseUUIDPipe) callId: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.realtimeClient.send(CALL_PATTERNS.REJECT, {
        callId,
        userId,
      })
    );
  }

  @Post('calls/:id/end')
  @ApiOperation({ summary: 'End an active call' })
  end(
    @Param('id', ParseUUIDPipe) callId: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.realtimeClient.send(CALL_PATTERNS.END, {
        callId,
        userId,
      })
    );
  }

  @Post('calls/:id/leave')
  @ApiOperation({ summary: 'Leave a call room' })
  leave(
    @Param('id', ParseUUIDPipe) callId: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.realtimeClient.send(CALL_PATTERNS.LEAVE, {
        callId,
        userId,
      })
    );
  }

  @Post('calls/:id/token')
  @ApiOperation({ summary: 'Refresh or fetch a short-lived LiveKit participant token' })
  getToken(
    @Param('id', ParseUUIDPipe) callId: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.realtimeClient.send(CALL_PATTERNS.TOKEN, {
        callId,
        userId,
      })
    );
  }

  @Public()
  @Post('webhooks/livekit')
  @ApiOperation({ summary: 'LiveKit webhook receiver (signature verified)' })
  handleWebhook(@Req() req: RawBodyRequest) {
    const rawBody = req.rawBody
      ? req.rawBody.toString('utf8')
      : JSON.stringify(req.body ?? {});
    const authHeader =
      typeof req.headers.authorization === 'string'
        ? req.headers.authorization
        : '';
    return firstValueFrom(
      this.clientService.realtimeClient.send(CALL_PATTERNS.WEBHOOK, {
        rawBody,
        authHeader,
      })
    );
  }
}
