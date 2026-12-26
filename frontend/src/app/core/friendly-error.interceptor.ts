import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { friendlyErrorMessage } from './friendly-error';

export const friendlyErrorInterceptor: HttpInterceptorFn = (request, next) =>
  next(request).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) {
        return throwError(() => error);
      }

      // Keep the status and response payload for developers, but expose a
      // short, translated message to the existing page-level error states.
      const originalPayload =
        error.error && typeof error.error === 'object' && !Array.isArray(error.error)
          ? error.error as Record<string, unknown>
          : {};

      const response = new HttpErrorResponse({
        error: {
          ...originalPayload,
          message: friendlyErrorMessage(error)
        },
        headers: error.headers,
        status: error.status,
        statusText: error.statusText,
        url: error.url || request.url
      });

      return throwError(() => response);
    })
  );
