import { HttpContext, HttpContextToken } from '@angular/common/http';
import { DestroyRef, Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, map, switchMap, throwError } from 'rxjs';

import { UserApi } from '../../api/user.api';
import { NotificationService } from '../notifications/notification.service';
import { SessionStore } from './session.store';

/**
 * Marca requisições cujo 401 não deve disparar "sessão expirada"
 * (ex.: a confirmação logo após o login, que trata o erro por conta própria).
 */
export const SKIP_SESSION_EXPIRY = new HttpContextToken<boolean>(() => false);

export const SESSION_EXPIRED_MESSAGE = 'Sua sessão expirou. Entre novamente.';

/** setTimeout aceita no máximo ~24,8 dias. */
const MAX_TIMEOUT = 2_147_483_647;

/** Aceita só caminhos internos, para evitar redirecionamento para outro site. */
export function safeReturnUrl(url: string | null | undefined): string {
  if (!url || !url.startsWith('/') || url.startsWith('//') || url.startsWith('/login')) return '/dashboard';
  return url;
}

/** Orquestra login, logout e expiração da sessão. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly userApi = inject(UserApi);
  private readonly session = inject(SessionStore);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private expiryTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.expiryTimer));
  }

  /**
   * Restaura a sessão salva ao abrir o painel (Requisito 2.3).
   * Se ela já venceu, é descartada; se não, agenda o encerramento para o horário do `exp`.
   */
  restore(): void {
    const current = this.session.session();
    if (!current) return;
    if (!this.session.isAuthenticated()) {
      this.session.clear();
      return;
    }
    this.scheduleExpiry(current.exp);
  }

  /**
   * Faz login e confirma a sessão consultando o próprio usuário (Requisito 2.9).
   * A senha só é usada nesta chamada; não é guardada em lugar nenhum.
   */
  login(username: string, password: string): Observable<void> {
    return this.userApi.login(username, password).pipe(
      switchMap((token) => {
        const session = this.session.start(token.trim(), username);
        const context = new HttpContext().set(SKIP_SESSION_EXPIRY, true);
        return this.userApi.getByUsername(username, context).pipe(map(() => session));
      }),
      map((session) => this.scheduleExpiry(session.exp)),
      catchError((error: unknown) => {
        this.session.clear();
        return throwError(() => error);
      }),
    );
  }

  /** "Sair" (Requisito 2.8). */
  logout(): void {
    clearTimeout(this.expiryTimer);
    this.session.clear();
    void this.router.navigate(['/login']);
  }

  /** Sessão vencida ou recusada pelo servidor (Requisitos 2.5 e 2.7). */
  expire(): void {
    if (!this.session.session()) return; // já tratado
    clearTimeout(this.expiryTimer);
    this.session.clear();
    const returnUrl = this.router.url;
    void this.router.navigate(['/login'], {
      queryParams: returnUrl && returnUrl !== '/' && !returnUrl.startsWith('/login') ? { returnUrl } : {},
    });
    this.notifications.info(SESSION_EXPIRED_MESSAGE);
  }

  private scheduleExpiry(exp: number | null): void {
    clearTimeout(this.expiryTimer);
    if (exp === null) return;
    const delay = Math.min(Math.max(exp - Date.now(), 0), MAX_TIMEOUT);
    this.expiryTimer = setTimeout(() => {
      if (this.session.isAuthenticated()) this.scheduleExpiry(exp);
      else this.expire();
    }, delay);
  }
}
