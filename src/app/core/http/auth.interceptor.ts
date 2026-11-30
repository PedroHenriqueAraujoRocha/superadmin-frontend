import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';

import { SessionStore } from '../auth/session.store';
import { APP_CONFIG, serviceForUrl } from '../config/app-config';

/**
 * Anexa `Authorization: Bearer <token>` às requisições para os microsserviços
 * (Requisito 2.6). O Gateway exige o token em todas as rotas, menos no login.
 * O token nunca é enviado para URLs fora das URLs base configuradas.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const config = inject(APP_CONFIG);
  const token = inject(SessionStore).session()?.token;
  const isApi = serviceForUrl(config, req.url) !== undefined;
  const isLogin = req.url.startsWith(`${config.userBaseUrl}/auth/login`);

  if (token && isApi && !isLogin && !req.headers.has('Authorization')) {
    return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
  }
  return next(req);
};
