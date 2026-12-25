import {
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { throwError } from 'rxjs';

function formatHttpException(exception: HttpException): {
  statusCode: number;
  message: string | string[];
  error: string;
  errorCode?: string;
} {
  const statusCode = exception.getStatus();
  const res = exception.getResponse();

  if (typeof res === 'string') {
    return { statusCode, message: res, error: res };
  }
  const r = res as {
    message?: string | string[];
    error?: string;
    errorCode?: string;
  };
  return {
    statusCode,
    message: r.message ?? 'Service error',
    error: r.error ?? exception.name,
    ...(typeof r.errorCode === 'string' && r.errorCode
      ? { errorCode: r.errorCode }
      : {}),
  };
}

@Catch(HttpException)
export class HttpExceptionToRpcFilter implements ExceptionFilter {
  catch(exception: HttpException) {
    return throwError(() => formatHttpException(exception));
  }
}

@Catch()
export class AllRpcExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown) {
    if (exception instanceof HttpException) {
      return throwError(() => formatHttpException(exception));
    }

    if (exception instanceof RpcException) {
      const err = exception.getError();
      return throwError(() => err);
    }

    const msg =
      exception instanceof Error ? exception.message : 'Internal server error';

    return throwError(() => ({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: msg,
      error: 'Internal Server Error',
    }));
  }
}
