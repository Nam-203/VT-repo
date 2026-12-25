import { Controller, UseFilters } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { PASSKEY_PATTERNS } from '@libs/contracts';
import { AllRpcExceptionsFilter } from '@libs/common';
import { PasskeysService } from './passkeys.service';

@Controller()
@UseFilters(AllRpcExceptionsFilter)
export class PasskeysController {
  constructor(private readonly passkeysService: PasskeysService) {}

  @MessagePattern(PASSKEY_PATTERNS.REGISTER_OPTIONS)
  options(
    @Payload()
    p: { userId: string; email?: string; displayName?: string; rpId?: string }
  ) {
    return this.passkeysService.createRegisterOptions(p);
  }

  @MessagePattern(PASSKEY_PATTERNS.REGISTER_VERIFY)
  verify(
    @Payload()
    p: {
      userId: string;
      credentialId: string;
      publicKey: string;
      deviceName?: string;
      challenge?: string;
      clientDataJSON?: string;
    }
  ) {
    return this.passkeysService.verifyRegister(p);
  }

  @MessagePattern(PASSKEY_PATTERNS.LOGIN_OPTIONS)
  loginOptions(@Payload() p: { email?: string; rpId?: string }) {
    return this.passkeysService.createLoginOptions(p ?? {});
  }

  @MessagePattern(PASSKEY_PATTERNS.LOGIN_VERIFY)
  loginVerify(
    @Payload()
    p: {
      challengeId: string;
      credentialId: string;
      clientDataJSON?: string;
      authenticatorData?: string;
      signature?: string;
      ipAddress: string;
      userAgent: string;
    }
  ) {
    return this.passkeysService.verifyLogin(p);
  }

  @MessagePattern(PASSKEY_PATTERNS.LIST)
  list(@Payload() p: { userId: string }) {
    return this.passkeysService.list(p.userId);
  }

  @MessagePattern(PASSKEY_PATTERNS.DELETE)
  remove(@Payload() p: { id: string; userId: string }) {
    return this.passkeysService.remove(p.id, p.userId);
  }
}
