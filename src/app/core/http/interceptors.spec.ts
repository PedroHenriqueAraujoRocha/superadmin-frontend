import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { AuthService, SKIP_SESSION_EXPIRY } from '../auth/auth.service';
import { SessionStore } from '../auth/session.store';
import { NotificationService } from '../notifications/notification.service';
import { ApiError } from '../errors/normalized-error';
import { authInterceptor } from './auth.interceptor';
import { errorInterceptor } from './error.interceptor';

describe('interceptors', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let session: SessionStore;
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
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
    session = TestBed.inject(SessionStore);
  });

  afterEach(() => controller.verify());

  describe('authInterceptor', () => {
    it('anexa o Bearer nas URLs dos três serviços', () => {
      session.start('tok', 'admin');
      for (const url of ['/api/user/usuarios', '/api/product/products', '/api/client/client']) {
        http.get(url).subscribe();
        expect(controller.expectOne(url).request.headers.get('Authorization')).toBe('Bearer tok');
      }
    });

    it('não anexa no login nem em URLs externas', () => {
      session.start('tok', 'admin');
      http.post('/api/user/auth/login', null).subscribe();
      expect(controller.expectOne('/api/user/auth/login').request.headers.has('Authorization')).toBe(false);
      http.get('https://exemplo.com/x').subscribe();
      expect(controller.expectOne('https://exemplo.com/x').request.headers.has('Authorization')).toBe(false);
    });

    it('não anexa sem sessão', () => {
      http.get('/api/product/products').subscribe();
      expect(controller.expectOne('/api/product/products').request.headers.has('Authorization')).toBe(false);
    });
  });

  describe('errorInterceptor', () => {
    it('converte a falha em ApiError com o serviço identificado', () => {
      let error: ApiError | undefined;
      http.get('/api/client/client/x').subscribe({ error: (e: ApiError) => (error = e) });
      controller
        .expectOne('/api/client/client/x')
        .flush({ title: 'Cliente não encontrado', status: 404, detail: 'Não existe' }, { status: 404, statusText: 'Not Found' });
      expect(error).toBeInstanceOf(ApiError);
      expect(error?.status).toBe(404);
      expect(error?.message).toBe('Não existe');
      expect(error?.service).toBe('client');
    });

    it('401 em rota autenticada encerra a sessão e volta para o login com returnUrl', async () => {
      const router = TestBed.inject(Router);
      const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
      vi.spyOn(router, 'url', 'get').mockReturnValue('/clientes?page=2');
      session.start('tok', 'admin');

      http.get('/api/product/products').subscribe({ error: () => undefined });
      controller.expectOne('/api/product/products').flush(null, { status: 401, statusText: 'Unauthorized' });

      expect(session.session()).toBeNull();
      expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: '/clientes?page=2' } });
      expect(notifications.info).toHaveBeenCalledWith('Sua sessão expirou. Entre novamente.');
    });

    it('401 no login não encerra sessão nem redireciona', () => {
      const expire = vi.spyOn(TestBed.inject(AuthService), 'expire');
      http.post('/api/user/auth/login', null).subscribe({ error: () => undefined });
      controller.expectOne('/api/user/auth/login').flush('Usuário ou senha incorretos', { status: 401, statusText: 'Unauthorized' });
      expect(expire).not.toHaveBeenCalled();
    });

    it('401 com SKIP_SESSION_EXPIRY não dispara expiração', () => {
      const expire = vi.spyOn(TestBed.inject(AuthService), 'expire');
      const context = new HttpContext().set(SKIP_SESSION_EXPIRY, true);
      http.get('/api/user/usuarios/listar-por-nome/a', { context }).subscribe({ error: () => undefined });
      controller.expectOne('/api/user/usuarios/listar-por-nome/a').flush(null, { status: 401, statusText: 'Unauthorized' });
      expect(expire).not.toHaveBeenCalled();
    });

    it('falha de rede vira "Serviço indisponível"', () => {
      let error: ApiError | undefined;
      http.get('/api/product/categories').subscribe({ error: (e: ApiError) => (error = e) });
      controller.expectOne('/api/product/categories').error(new ProgressEvent('error'));
      expect(error?.status).toBe(0);
      expect(error?.message).toBe('Serviço de produtos indisponível. Tente novamente em instantes.');
    });
  });
});
