import { HttpTestingController } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { SESSION_STORAGE_KEY } from '../../core/auth/session.store';
import { byText, componentTestProviders, expectNoA11yViolations, settle, typeInto } from '../../../testing/test-helpers';
import { AUTH_UNAVAILABLE, INVALID_CREDENTIALS, LoginPage } from './login.page';

@Component({ template: 'ok' })
class StubPage {}

describe('LoginPage', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: componentTestProviders([
        { path: 'login', component: LoginPage },
        { path: 'dashboard', component: StubPage },
        { path: 'clientes', component: StubPage },
      ]),
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create('/login?returnUrl=%2Fclientes');
  });

  afterEach(() => http.verify());

  const el = () => harness.routeNativeElement as HTMLElement;
  const username = () => el().querySelector<HTMLInputElement>('input[formcontrolname=username]')!;
  const password = () => el().querySelector<HTMLInputElement>('input[formcontrolname=password]')!;
  const submit = async () => {
    byText<HTMLButtonElement>(el(), 'button', 'Entrar').click();
    await settle(harness.fixture);
  };

  it('não tem violações de acessibilidade', async () => {
    await expectNoA11yViolations(harness.fixture);
  });

  it('campos vazios mostram "obrigatório" e não enviam requisição', async () => {
    await submit();
    expect(el().textContent).toContain('Informe o usuário');
    expect(el().textContent).toContain('Informe a senha');
    http.expectNone(() => true);
  });

  it('401: mensagem de credenciais inválidas, mantém usuário e limpa senha', async () => {
    typeInto(username(), 'admin');
    typeInto(password(), 'errada');
    await submit();

    const req = http.expectOne((r) => r.url === '/api/user/auth/login');
    expect(req.request.params.get('username')).toBe('admin');
    // Durante a requisição, o botão fica desabilitado (Requisito 1.7).
    expect(byText<HTMLButtonElement>(el(), 'button', 'Entrar').disabled).toBe(true);

    req.flush('Usuário ou senha incorretos', { status: 401, statusText: 'Unauthorized' });
    await settle(harness.fixture);

    expect(el().querySelector('[role=alert]')?.textContent).toContain(INVALID_CREDENTIALS);
    expect(username().value).toBe('admin');
    expect(password().value).toBe('');
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('serviço fora do ar: mensagem de indisponibilidade', async () => {
    typeInto(username(), 'admin');
    typeInto(password(), 'x');
    await submit();
    http.expectOne((r) => r.url === '/api/user/auth/login').error(new ProgressEvent('error'));
    await settle(harness.fixture);
    expect(el().querySelector('[role=alert]')?.textContent).toContain(AUTH_UNAVAILABLE);
  });

  it('sucesso: guarda a sessão sem a senha e volta para a rota pedida', async () => {
    typeInto(username(), 'admin');
    typeInto(password(), 'minha-senha');
    await submit();
    http.expectOne((r) => r.url === '/api/user/auth/login').flush('a.eyJzdWIiOiJhZG1pbiJ9.c');
    http.expectOne('/api/user/usuarios/listar-por-nome/admin').flush({ id: 1, username: 'admin', password: 'hash' });
    await settle(harness.fixture);

    expect(TestBed.inject(Router).url).toBe('/clientes');
    const saved = localStorage.getItem(SESSION_STORAGE_KEY) ?? '';
    expect(saved).toContain('admin');
    expect(saved).not.toContain('minha-senha');
  });

  it('botão alterna a visibilidade da senha', async () => {
    const toggle = el().querySelector<HTMLButtonElement>('button[aria-label="Mostrar senha"]')!;
    toggle.click();
    await settle(harness.fixture);
    expect(password().type).toBe('text');
  });
});
