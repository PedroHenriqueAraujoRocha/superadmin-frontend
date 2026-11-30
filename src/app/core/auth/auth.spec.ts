import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';

import { authInterceptor } from '../http/auth.interceptor';
import { errorInterceptor } from '../http/error.interceptor';
import { NotificationService } from '../notifications/notification.service';
import { authGuard, guestGuard } from './auth.guards';
import { AuthService, safeReturnUrl } from './auth.service';
import { readJwtExpiration } from './jwt';
import { SESSION_STORAGE_KEY, SessionStore } from './session.store';

/** Monta um JWT sem assinatura válida (o painel só lê o `exp`). */
function fakeJwt(payload: object): string {
  const encode = (obj: object) => btoa(JSON.stringify(obj)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${encode({ alg: 'HS256' })}.${encode(payload)}.assinatura`;
}

describe('autenticação', () => {
  const notifications = { info: vi.fn(), success: vi.fn(), error: vi.fn() };

  beforeEach(() => {
    localStorage.clear();
    notifications.info.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
        provideHttpClientTesting(),
        { provide: NotificationService, useValue: notifications },
      ],
    });
  });

  describe('readJwtExpiration', () => {
    it('lê o exp em milissegundos', () => {
      expect(readJwtExpiration(fakeJwt({ sub: 'a', exp: 1_900_000_000 }))).toBe(1_900_000_000_000);
    });
    it('retorna null sem exp ou com token inválido', () => {
      expect(readJwtExpiration(fakeJwt({ sub: 'a' }))).toBeNull();
      expect(readJwtExpiration('nao-e-jwt')).toBeNull();
      expect(readJwtExpiration('a.%%%.c')).toBeNull();
    });
  });

  describe('SessionStore', () => {
    it('persiste token e username, nunca a senha, e considera a expiração', () => {
      const store = TestBed.inject(SessionStore);
      const exp = Math.floor(Date.now() / 1000) + 3600;
      store.start(fakeJwt({ exp }), 'admin');

      const saved = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) ?? '{}');
      expect(Object.keys(saved).sort()).toEqual(['exp', 'token', 'username']);
      expect(store.isAuthenticated()).toBe(true);
      expect(store.isAuthenticated(exp * 1000 + 1)).toBe(false);

      store.clear();
      expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
      expect(store.isAuthenticated()).toBe(false);
    });

    it('restaura a sessão salva ao recarregar', () => {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ token: 't', username: 'u', exp: null }));
      expect(TestBed.inject(SessionStore).username()).toBe('u');
    });
  });

  describe('guards', () => {
    const state = (url: string) => ({ url }) as RouterStateSnapshot;
    const route = {} as ActivatedRouteSnapshot;

    it('authGuard manda para o login com returnUrl quando não há sessão', () => {
      const result = TestBed.runInInjectionContext(() => authGuard(route, state('/clientes?page=1'))) as UrlTree;
      expect(TestBed.inject(Router).serializeUrl(result)).toBe('/login?returnUrl=%2Fclientes%3Fpage%3D1');
    });

    it('authGuard libera com sessão válida', () => {
      TestBed.inject(SessionStore).start(fakeJwt({ exp: Date.now() / 1000 + 60 }), 'admin');
      expect(TestBed.runInInjectionContext(() => authGuard(route, state('/clientes')))).toBe(true);
    });

    it('authGuard limpa sessão vencida e avisa', () => {
      const store = TestBed.inject(SessionStore);
      store.start(fakeJwt({ exp: Date.now() / 1000 - 60 }), 'admin');
      const result = TestBed.runInInjectionContext(() => authGuard(route, state('/dashboard')));
      expect(result).toBeInstanceOf(UrlTree);
      expect(store.session()).toBeNull();
      expect(notifications.info).toHaveBeenCalledWith('Sua sessão expirou. Entre novamente.');
    });

    it('guestGuard manda quem está logado para o Dashboard', () => {
      expect(TestBed.runInInjectionContext(() => guestGuard(route, state('/login')))).toBe(true);
      TestBed.inject(SessionStore).start(fakeJwt({}), 'admin');
      const result = TestBed.runInInjectionContext(() => guestGuard(route, state('/login'))) as UrlTree;
      expect(TestBed.inject(Router).serializeUrl(result)).toBe('/dashboard');
    });
  });

  describe('AuthService', () => {
    it('login: obtém o token, confirma o usuário com Bearer e guarda a sessão', () => {
      const auth = TestBed.inject(AuthService);
      const http = TestBed.inject(HttpTestingController);
      const token = fakeJwt({ sub: 'admin', exp: Date.now() / 1000 + 3600 });
      let done = false;

      auth.login('admin', 'senha').subscribe(() => (done = true));
      http.expectOne((r) => r.url === '/api/user/auth/login').flush(token);
      const confirm = http.expectOne('/api/user/usuarios/listar-por-nome/admin');
      expect(confirm.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
      confirm.flush({ id: 1, username: 'admin', password: 'hash' });

      expect(done).toBe(true);
      expect(TestBed.inject(SessionStore).username()).toBe('admin');
      expect(localStorage.getItem(SESSION_STORAGE_KEY)).not.toContain('senha');
      http.verify();
    });

    it('login: se a confirmação falhar, não deixa sessão', () => {
      const auth = TestBed.inject(AuthService);
      const http = TestBed.inject(HttpTestingController);
      let failed = false;
      auth.login('admin', 'senha').subscribe({ error: () => (failed = true) });
      http.expectOne((r) => r.url === '/api/user/auth/login').flush('tok');
      http.expectOne('/api/user/usuarios/listar-por-nome/admin').flush(null, { status: 403, statusText: 'Forbidden' });
      expect(failed).toBe(true);
      expect(TestBed.inject(SessionStore).session()).toBeNull();
    });

    it('logout limpa a sessão e vai para o login', () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      TestBed.inject(SessionStore).start('tok', 'admin');
      TestBed.inject(AuthService).logout();
      expect(TestBed.inject(SessionStore).session()).toBeNull();
      expect(navigate).toHaveBeenCalledWith(['/login']);
    });

    it('expira a sessão no horário do exp', () => {
      vi.useFakeTimers();
      try {
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        TestBed.inject(SessionStore).start(fakeJwt({ exp: Math.floor(Date.now() / 1000) + 10 }), 'admin');
        TestBed.inject(AuthService).restore();
        vi.advanceTimersByTime(11_000);
        expect(TestBed.inject(SessionStore).session()).toBeNull();
        expect(navigate).toHaveBeenCalled();
        expect(notifications.info).toHaveBeenCalledWith('Sua sessão expirou. Entre novamente.');
      } finally {
        vi.useRealTimers();
      }
    });

    it('safeReturnUrl aceita só caminhos internos', () => {
      expect(safeReturnUrl('/clientes?page=1')).toBe('/clientes?page=1');
      expect(safeReturnUrl('//evil.com')).toBe('/dashboard');
      expect(safeReturnUrl('https://evil.com')).toBe('/dashboard');
      expect(safeReturnUrl('/login')).toBe('/dashboard');
      expect(safeReturnUrl(null)).toBe('/dashboard');
    });
  });
});
