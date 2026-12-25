import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { SendMailOptions, Transporter } from 'nodemailer';

export const MAIL_TRANSPORTER = Symbol('MAIL_TRANSPORTER');

@Injectable()
export class EmailService {
  constructor(
    @Inject(MAIL_TRANSPORTER) private readonly transporter: Transporter,
    private readonly configService: ConfigService
  ) {}

  async SendEMail(
    email: string,
    subject: string,
    htmlContent: string,
    attachments?: SendMailOptions['attachments']
  ) {
    const from =
      this.configService.get<string>('MAIL_FROM') ??
      '"Social Network" <no-reply@example.com>';

    return this.transporter.sendMail({
      from,
      to: email,
      subject,
      html: htmlContent,
      attachments,
    });
  }
}
