import { Controller, UseFilters } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { AllRpcExceptionsFilter } from '@libs/common';
import { CALL_PATTERNS } from '@libs/contracts';
import { CallType } from './call.entities';
import { CallsService } from './calls.service';

@Controller()
@UseFilters(AllRpcExceptionsFilter)
export class CallsController {
  constructor(private readonly callsService: CallsService) {}

  @MessagePattern(CALL_PATTERNS.START)
  start(
    @Payload()
    payload: { conversationId: string; callerId: string; callType: CallType }
  ) {
    return this.callsService.startCall(payload);
  }

  @MessagePattern(CALL_PATTERNS.ACCEPT)
  accept(@Payload() payload: { callId: string; userId: string }) {
    return this.callsService.acceptCall(payload);
  }

  @MessagePattern(CALL_PATTERNS.REJECT)
  reject(@Payload() payload: { callId: string; userId: string }) {
    return this.callsService.rejectCall(payload);
  }

  @MessagePattern(CALL_PATTERNS.END)
  end(@Payload() payload: { callId: string; userId: string }) {
    return this.callsService.endCall(payload);
  }

  @MessagePattern(CALL_PATTERNS.LEAVE)
  leave(@Payload() payload: { callId: string; userId: string }) {
    return this.callsService.leaveCall(payload);
  }

  @MessagePattern(CALL_PATTERNS.TOKEN)
  getToken(@Payload() payload: { callId: string; userId: string }) {
    return this.callsService.getToken(payload);
  }

  @MessagePattern(CALL_PATTERNS.HISTORY)
  history(@Payload() payload: { userId: string }) {
    return this.callsService.getHistory(payload.userId);
  }

  @MessagePattern(CALL_PATTERNS.WEBHOOK)
  webhook(@Payload() payload: { rawBody: string; authHeader: string }) {
    return this.callsService.handleWebhook(payload);
  }
}
