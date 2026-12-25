/* eslint-disable no-prototype-builtins */
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { TApiResponse } from '../types/types';

@Injectable()
export class ApiResponseInterceptor<T>
  implements NestInterceptor<T, TApiResponse<T>>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler
  ): Observable<TApiResponse<T>> {
    const isHttp = context.getType() === 'http';
    const statusCode = isHttp
      ? context.switchToHttp().getResponse()?.statusCode ?? 200
      : 200;

    return next.handle().pipe(
      map((data) => {
        const response: TApiResponse<T> = {
          success: true,
          statusCode,
          message: data?.message || 'Success',
          data: data?.hasOwnProperty('data') ? data.data : data,
          timestamp: new Date().toISOString(),
        };
        if (data?.message && Object.keys(data).length === 1) {
          response.data = undefined;
        }
        if (data?.hasOwnProperty('data')) {
          response.data = data?.data;
        }
        if (data?.pagination) {
          response.pagination = data.pagination;
        }
        if (data?.meta) {
          response.meta = data.meta;
        }
        return response;
      })
    );
  }
}
