import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { RpcException } from '@nestjs/microservices';
import { RequestWithCorrelationId } from '../logger/correlation-id.middleware';

type ExceptionResponse = {
  success: false;
  statusCode: number;
  errorCode: string;
  message: string;
  correlationId?: string;
  timestamp: string;
  path: string;
};

interface ServiceErrorPayload {
  statusCode?: number;
  status?: number;
  errorCode?: string;
  message?: string | string[];
  error?: string;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  public catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithCorrelationId>();
    const isProd = process.env.NODE_ENV === 'production';

    const { status, message, errorCode } =
      this.determineExceptionDetails(exception);

    if (status >= 500) {
      this.logger.error(
        `[${request?.correlationId ?? 'n/a'}] ${request?.method} ${request?.url} -> ${status}: ${message}`,
        exception instanceof Error ? exception.stack : undefined
      );
    }

    const safeMessage =
      isProd && status >= 500 ? 'Internal server error' : message;

    const responseBody: ExceptionResponse = {
      success: false,
      statusCode: status,
      errorCode,
      message: safeMessage,
      correlationId: request?.correlationId,
      timestamp: new Date().toISOString(),
      path: request?.url ?? '',
    };

    response.status(status).json(responseBody);
  }

  private determineExceptionDetails(exception: unknown): {
    status: number;
    message: string;
    errorCode: string;
  } {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const errorCode =
        typeof body === 'object' &&
        body !== null &&
        'errorCode' in body &&
        typeof (body as ServiceErrorPayload).errorCode === 'string'
          ? ((body as ServiceErrorPayload).errorCode as string)
          : this.defaultErrorCode(status);

      return {
        status,
        message: this.extractHttpExceptionMessage(exception),
        errorCode,
      };
    }

    if (exception instanceof RpcException) {
      const err = exception.getError() as ServiceErrorPayload | string;
      if (typeof err === 'string') {
        return {
          status: HttpStatus.BAD_REQUEST,
          message: err,
          errorCode: 'SERVICE_ERROR',
        };
      }
      const status = err.statusCode ?? err.status ?? HttpStatus.BAD_REQUEST;
      return {
        status,
        message: this.extractMessage(err.message) ?? err.error ?? 'Service error',
        errorCode: err.errorCode ?? this.defaultErrorCode(status),
      };
    }

    if (exception instanceof Error) {
      if (exception.name === 'TimeoutError') {
        return {
          status: HttpStatus.GATEWAY_TIMEOUT,
          message: 'Dịch vụ tạm thời phản hồi chậm. Vui lòng thử lại sau.',
          errorCode: 'SERVICE_UNAVAILABLE',
        };
      }
      if (this.isConnectionError(exception)) {
        return {
          status: HttpStatus.SERVICE_UNAVAILABLE,
          message: 'Dịch vụ tạm thời gián đoạn. Vui lòng thử lại sau.',
          errorCode: 'SERVICE_UNAVAILABLE',
        };
      }
      const parsed = this.tryParseError(exception.message);
      if (parsed) return parsed;
      return {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        message:
          exception.message?.trim() ||
          'Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.',
        errorCode: 'INTERNAL_ERROR',
      };
    }

    if (exception !== null && typeof exception === 'object') {
      const raw = exception as ServiceErrorPayload & {
        status?: string | number;
        error?: string | ServiceErrorPayload;
      };
      const obj =
        raw.error && typeof raw.error === 'object' ? raw.error : raw;
      const numericStatus =
        typeof obj.statusCode === 'number'
          ? obj.statusCode
          : typeof obj.status === 'number'
            ? obj.status
            : undefined;
      if (numericStatus) {
        return {
          status: numericStatus,
          message:
            this.extractMessage(obj.message) ??
            (typeof obj.error === 'string' ? obj.error : undefined) ??
            'Service error',
          errorCode: obj.errorCode ?? this.defaultErrorCode(numericStatus),
        };
      }
      if (obj.message) {
        return {
          status: HttpStatus.INTERNAL_SERVER_ERROR,
          message: this.extractMessage(obj.message) ?? 'Service error',
          errorCode: obj.errorCode ?? 'INTERNAL_ERROR',
        };
      }
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
      errorCode: 'INTERNAL_ERROR',
    };
  }

  private defaultErrorCode(status: number): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return 'VALIDATION_ERROR';
      case HttpStatus.UNAUTHORIZED:
        return 'AUTH_TOKEN_INVALID';
      case HttpStatus.FORBIDDEN:
        return 'ADMIN_FORBIDDEN';
      case HttpStatus.NOT_FOUND:
        return 'RESOURCE_NOT_FOUND';
      case HttpStatus.CONFLICT:
        return 'RESOURCE_CONFLICT';
      case HttpStatus.TOO_MANY_REQUESTS:
        return 'RATE_LIMIT_EXCEEDED';
      case HttpStatus.SERVICE_UNAVAILABLE:
      case HttpStatus.GATEWAY_TIMEOUT:
        return 'SERVICE_UNAVAILABLE';
      default:
        return status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_FAILED';
    }
  }

  private tryParseError(
    raw: string
  ): { status: number; message: string; errorCode: string } | null {
    try {
      const parsed: ServiceErrorPayload = JSON.parse(raw);
      if (parsed && (parsed.statusCode || parsed.status)) {
        const status =
          parsed.statusCode ?? parsed.status ?? HttpStatus.INTERNAL_SERVER_ERROR;
        return {
          status,
          message:
            this.extractMessage(parsed.message) ?? parsed.error ?? 'Service error',
          errorCode: parsed.errorCode ?? this.defaultErrorCode(status),
        };
      }
    } catch {
      // Not JSON payload, ignore
    }
    return null;
  }

  private isConnectionError(exception: Error): boolean {
    const connCodes = new Set([
      'ECONNREFUSED',
      'ECONNRESET',
      'EHOSTUNREACH',
      'ENOTFOUND',
      'EPIPE',
    ]);
    const maybeErr = exception as Error & {
      code?: string;
      errors?: Array<{ code?: string }>;
    };
    if (maybeErr.code && connCodes.has(maybeErr.code)) return true;
    if (exception.name === 'AggregateError' && Array.isArray(maybeErr.errors)) {
      return maybeErr.errors.some(
        (inner) => inner?.code && connCodes.has(inner.code)
      );
    }
    return false;
  }

  private extractMessage(msg: string | string[] | undefined): string | null {
    if (!msg) return null;
    if (Array.isArray(msg)) return msg.join('; ');
    return msg;
  }

  private extractHttpExceptionMessage(exception: HttpException): string {
    const response = exception.getResponse();
    if (typeof response === 'string') return response;
    const r = response as { message?: string | string[] };
    return this.extractMessage(r.message) ?? 'HTTP error';
  }
}
