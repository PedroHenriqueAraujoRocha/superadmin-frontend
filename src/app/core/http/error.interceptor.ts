import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

import { AuthService, SKIP_SESSION_EXPIRY } from '../auth/auth.service';
import { APP_CONFIG, serviceForUrl } from '../config/app-config';
import { normalizeError } from '../errors/error-normalizer';
import { ApiError } from '../errors/normalized-error';

/**
 * Converte toda falha HTTP em ApiError (Erro_Normalizado), para as telas lidarem
 * com um único formato (Requisito 13.1).
 *
 * Se uma requisição autenticada recebe 401, a sessão é encerrada e o usuário volta
 * para o login com a mensagem "Sua sessão expirou" (Requisito 2.7).
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const config = inject(APP_CONFIG);
  const auth = inject(AuthService);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) return throwError(() => error);

      const service = serviceForUrl(config, req.url);
      const normalized = normalizeError(error.status, error.error, service);

      const isLogin = req.url.startsWith(`${config.userBaseUrl}/auth/login`);
      if (error.status === 401 && !isLogin && !req.context.get(SKIP_SESSION_EXPIRY)) {
        auth.expire();
      }
      return throwError(() => new ApiError(normalized));
    }),
  );
};
