import { Global, Module } from '@nestjs/common';
import { PassportModule as NestPassportModule } from '@nestjs/passport';
@Global()
@Module({
  imports: [NestPassportModule.register({ defaultStrategy: 'local' })],
  exports: [NestPassportModule],
})
export class PassportModule {}
