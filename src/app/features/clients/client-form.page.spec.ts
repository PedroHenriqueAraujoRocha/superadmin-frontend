import { HttpTestingController } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { byText, componentTestProviders, expectNoA11yViolations, settle, typeInto } from '../../../testing/test-helpers';
import { ClientFormPage, DUPLICATE_CNPJ } from './client-form.page';

@Component({ template: 'detalhe' })
class StubDetail {}

describe('ClientFormPage', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: componentTestProviders([
        { path: 'clientes/novo', component: ClientFormPage },
        { path: 'clientes/:id/editar', component: ClientFormPage },
        { path: 'clientes/:id', component: StubDetail },
      ]),
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const el = () => harness.routeNativeElement as HTMLElement;
  const field = (name: string) => el().querySelector<HTMLInputElement>(`[formcontrolname=${name}]`)!;
  const save = async () => {
    byText<HTMLButtonElement>(el(), 'button', 'Salvar').click();
    await settle(harness.fixture);
  };

  async function fillValid(cnpj = '11222333000181') {
    typeInto(field('razaoSocial'), 'Acme Alimentos LTDA');
    typeInto(field('cnpj'), cnpj);
    typeInto(field('email'), 'contato@acme.com.br');
    typeInto(field('telefone'), '(48) 3622-0000');
    await settle(harness.fixture);
  }

  it('aplica a máscara de CNPJ com letras maiúsculas', async () => {
    harness = await RouterTestingHarness.create('/clientes/novo');
    typeInto(field('cnpj'), '12abc34501de35');
    await settle(harness.fixture);
    expect(field('cnpj').value).toBe('12.ABC.345/01DE-35');
  });

  it('CNPJ e telefone inválidos mostram mensagem e não enviam', async () => {
    harness = await RouterTestingHarness.create('/clientes/novo');
    await fillValid('11222333000180');
    typeInto(field('telefone'), '48 abc');
    await save();
    expect(el().textContent).toContain('CNPJ inválido');
    expect(el().textContent).toContain('Use apenas dígitos, espaços e + ( ) -');
    http.expectNone(() => true);
    await expectNoA11yViolations(harness.fixture);
  });

  it('cadastro válido: POST com CNPJ normalizado e abre o detalhe', async () => {
    harness = await RouterTestingHarness.create('/clientes/novo');
    await fillValid('11.222.333/0001-81');
    await save();

    const req = http.expectOne({ method: 'POST', url: '/api/client/client' });
    expect(req.request.body.cnpj).toBe('11222333000181');
    expect(byText<HTMLButtonElement>(el(), 'button', 'Salvando…').disabled).toBe(true);
    req.flush({ id: 'novo-id' }, { status: 201, statusText: 'Created' });
    await settle(harness.fixture);
    expect(TestBed.inject(Router).url).toBe('/clientes/novo-id');
  });

  it('409: marca o CNPJ como duplicado', async () => {
    harness = await RouterTestingHarness.create('/clientes/novo');
    await fillValid();
    await save();
    http
      .expectOne({ method: 'POST', url: '/api/client/client' })
      .flush({ title: 'CNPJ já cadastrado', status: 409, detail: 'x' }, { status: 409, statusText: 'Conflict' });
    await settle(harness.fixture);
    expect(el().textContent).toContain(DUPLICATE_CNPJ);
  });

  it('400 com errors: mostra cada mensagem no campo correspondente', async () => {
    harness = await RouterTestingHarness.create('/clientes/novo');
    await fillValid();
    await save();
    http.expectOne({ method: 'POST', url: '/api/client/client' }).flush(
      { title: 'Erro de validação', status: 400, detail: 'Dados inválidos', errors: { email: 'E-mail já usado por outro cliente' } },
      { status: 400, statusText: 'Bad Request' },
    );
    await settle(harness.fixture);
    expect(el().textContent).toContain('E-mail já usado por outro cliente');
  });

  it('edição: CNPJ somente leitura e PUT sem cnpj', async () => {
    harness = await RouterTestingHarness.create('/clientes/abc/editar');
    http.expectOne('/api/client/client/abc').flush({
      id: 'abc',
      razaoSocial: 'Acme',
      nomeFantasia: null,
      cnpj: '11222333000181',
      email: 'a@b.com',
      telefone: null,
      status: 'ATIVO',
      dataCadastro: '',
      dataAtualizacao: '',
    });
    await settle(harness.fixture);
    expect(field('cnpj').value).toBe('11.222.333/0001-81');
    expect(field('cnpj').readOnly).toBe(true);

    typeInto(field('razaoSocial'), 'Acme Nova');
    await save();
    const req = http.expectOne({ method: 'PUT', url: '/api/client/client/abc' });
    expect(req.request.body).toEqual({ razaoSocial: 'Acme Nova', nomeFantasia: null, email: 'a@b.com', telefone: null });
    req.flush({ id: 'abc' });
    await settle(harness.fixture);
    expect(TestBed.inject(Router).url).toBe('/clientes/abc');
  });
});
