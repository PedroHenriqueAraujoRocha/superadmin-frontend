import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { NotificationService } from '../notifications/notification.service';
import { SESSION_EXPIRED_MESSAGE } from './auth.service';
import { SessionStore } from './session.store';

/**
 * Guarda das rotas internas (Requisito 2.1): sem sessão válida, manda para o login
 * guardando a rota pedida em `returnUrl`.
 */
export const authGuard: CanActivateFn = (_route, state) => {
  const session = inject(SessionStore);
  const router = inject(Router);
  if (session.isAuthenticated()) return true;

  if (session.session()) {
    // Havia sessão, mas ela venceu (Requisito 2.5).
    session.clear();
    inject(NotificationService).info(SESSION_EXPIRED_MESSAGE);
  }
  const queryParams = state.url && state.url !== '/' ? { returnUrl: state.url } : {};
  return router.createUrlTree(['/login'], { queryParams });
};

/** Guarda da tela de login (Requisito 2.2): quem já está logado vai para o Dashboard. */
export const guestGuard: CanActivateFn = () => {
  const session = inject(SessionStore);
  return session.isAuthenticated() ? inject(Router).createUrlTree(['/dashboard']) : true;
};
