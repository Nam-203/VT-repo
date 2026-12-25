import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { createTransport, Transporter } from 'nodemailer';
import { EmailService, MAIL_TRANSPORTER } from './email.service';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: MAIL_TRANSPORTER,
      inject: [ConfigService],
      useFactory: (configService: ConfigService): Transporter => {
        const user = configService.get<string>('MAILDEV_USER');
        const pass = configService.get<string>('MAILDEV_PASS');
        const host = configService.get<string>('MAIL_HOST') ?? 'localhost';
        const port = parseInt(
          configService.get<string>('MAIL_PORT') ?? '1025',
          10
        );
        const secure = configService.get<string>('MAIL_SECURE') === 'true';

        return createTransport({
          host,
          port,
          secure,
          ...(user && pass ? { auth: { user, pass } } : {}),
        });
      },
    },
    EmailService,
  ],
  exports: [EmailService, MAIL_TRANSPORTER],
})
export class EmailModule {}
