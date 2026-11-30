import { Injectable, computed, signal } from '@angular/core';

import { readJwtExpiration } from './jwt';

/** Sessão do Usuário_Admin. A senha nunca faz parte dela (Requisito 1.8). */
export interface Session {
  token: string;
  username: string;
  /** Expiração em epoch ms, ou null se o token não tiver `exp`. */
  exp: number | null;
}

export const SESSION_STORAGE_KEY = 'ee.session';

/**
 * Fonte única da Sessão, guardada em um signal e persistida no localStorage
 * para sobreviver ao recarregamento da página (Requisito 2.3).
 */
@Injectable({ providedIn: 'root' })
export class SessionStore {
  private readonly _session = signal<Session | null>(readFromStorage());

  readonly session = this._session.asReadonly();
  readonly username = computed(() => this._session()?.username ?? null);

  /** Verdadeiro se existe sessão e ela ainda não venceu. */
  isAuthenticated(now = Date.now()): boolean {
    const s = this._session();
    return !!s && (s.exp === null || s.exp > now);
  }

  /** Cria a sessão a partir do token recebido no login. */
  start(token: string, username: string): Session {
    const session: Session = { token, username, exp: readJwtExpiration(token) };
    this._session.set(session);
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } catch {
      // localStorage indisponível (modo privado restrito): a sessão vale só nesta aba.
    }
    return session;
  }

  clear(): void {
    this._session.set(null);
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // ignora
    }
  }
}

function readFromStorage(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<Session>;
    if (typeof value.token !== 'string' || typeof value.username !== 'string') return null;
    return { token: value.token, username: value.username, exp: typeof value.exp === 'number' ? value.exp : null };
  } catch {
    return null;
  }
}
