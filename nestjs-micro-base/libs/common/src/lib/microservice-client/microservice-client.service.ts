import { Injectable } from '@nestjs/common';
import {
  ClientProxy,
  ClientProxyFactory,
  Transport,
} from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';

const DEFAULT_RPC_TIMEOUT_MS = Number(process.env.RPC_TIMEOUT_MS) || 15000;

@Injectable()
export class ClientService {
  private createTcpClient(host: string, port: number): ClientProxy {
    const client = ClientProxyFactory.create({
      transport: Transport.TCP,
      options: { host, port },
    });
    const rawSend = client.send.bind(client);
    client.send = (<TResult = unknown, TInput = unknown>(
      pattern: unknown,
      data: TInput
    ) =>
      rawSend<TResult, TInput>(pattern, data).pipe(
        timeout(DEFAULT_RPC_TIMEOUT_MS)
      )) as ClientProxy['send'];
    return client;
  }

  public readonly authClient = this.createTcpClient(
    process.env.AUTH_SERVICE_HOST ?? 'localhost',
    parseInt(process.env.AUTH_SERVICE_PORT ?? '3001', 10)
  );

  public readonly socialClient = this.createTcpClient(
    process.env.SOCIAL_SERVICE_HOST ?? 'localhost',
    parseInt(process.env.SOCIAL_SERVICE_PORT ?? '3002', 10)
  );

  public readonly realtimeClient = this.createTcpClient(
    process.env.REALTIME_SERVICE_HOST ?? 'localhost',
    parseInt(process.env.REALTIME_SERVICE_PORT ?? '3004', 10)
  );

  /** Sends an RPC message over a NestJS ClientProxy with a bounded timeout. */
  async sendWithTimeout<TResult = unknown, TInput = unknown>(
    client: ClientProxy,
    pattern: string,
    payload: TInput,
    timeoutMs: number = DEFAULT_RPC_TIMEOUT_MS
  ): Promise<TResult> {
    return firstValueFrom(
      client.send<TResult, TInput>(pattern, payload).pipe(timeout(timeoutMs))
    );
  }
}
