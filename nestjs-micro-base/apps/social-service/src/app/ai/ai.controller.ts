import { Controller, UseFilters } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { AI_PATTERNS } from '@libs/contracts';
import { AllRpcExceptionsFilter } from '@libs/common';
import { AiAssistMode, AiService } from './ai.service';

@Controller()
@UseFilters(AllRpcExceptionsFilter)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @MessagePattern(AI_PATTERNS.ASSIST)
  assist(
    @Payload()
    p: {
      userId: string;
      mode: AiAssistMode;
      text?: string;
      postId?: string;
    }
  ) {
    return this.aiService.assist(p);
  }
}
