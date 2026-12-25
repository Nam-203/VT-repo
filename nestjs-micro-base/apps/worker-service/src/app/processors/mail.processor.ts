import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { EmailService, QUEUE_NAMES } from '@libs/common';

export interface SendMailJobData {
  to: string;
  subject: string;
  html: string;
}

@Processor(QUEUE_NAMES.MAIL, { concurrency: 10 })
export class MailProcessor extends WorkerHost {
  private readonly logger = new Logger(MailProcessor.name);

  constructor(private readonly emailService: EmailService) {
    super();
  }

  async process(job: Job<SendMailJobData>): Promise<void> {
    this.logger.log(`Processing mail job ${job.id} (${job.name})`);
    await this.emailService.SendEMail(
      job.data.to,
      job.data.subject,
      job.data.html
    );
  }
}
