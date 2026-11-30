import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ClientApi } from './client.api';

describe('ClientApi', () => {
  let api: ClientApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(ClientApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('list: envia page e size e omite filtros vazios', () => {
    api.list({ page: 0, size: 20, nome: '', status: undefined }).subscribe();
    const req = http.expectOne((r) => r.url === '/api/client/client');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('page')).toBe('0');
    expect(req.request.params.get('size')).toBe('20');
    expect(req.request.params.has('nome')).toBe(false);
    expect(req.request.params.has('status')).toBe(false);
    req.flush({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });
  });

  it('list: envia nome e status quando preenchidos e limita size a 100', () => {
    api.list({ page: 2, size: 500, nome: ' Acme ', status: 'ATIVO' }).subscribe();
    const req = http.expectOne((r) => r.url === '/api/client/client');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('size')).toBe('100');
    expect(req.request.params.get('nome')).toBe('Acme');
    expect(req.request.params.get('status')).toBe('ATIVO');
    req.flush({ content: [], page: 2, size: 100, totalElements: 0, totalPages: 0 });
  });

  it('list: corrige página e tamanho inválidos', () => {
    api.list({ page: -3, size: 0 }).subscribe();
    const req = http.expectOne((r) => r.url === '/api/client/client');
    expect(req.request.params.get('page')).toBe('0');
    expect(req.request.params.get('size')).toBe('1');
    req.flush({ content: [], page: 0, size: 1, totalElements: 0, totalPages: 0 });
  });

  it('create: POST com CNPJ normalizado e opcionais vazios como null', () => {
    api
      .create({ razaoSocial: ' Acme LTDA ', nomeFantasia: '', cnpj: '12.abc.345/01de-35', email: 'a@b.com', telefone: '  ' })
      .subscribe();
    const req = http.expectOne({ method: 'POST', url: '/api/client/client' });
    expect(req.request.body).toEqual({
      razaoSocial: 'Acme LTDA',
      nomeFantasia: null,
      cnpj: '12ABC34501DE35',
      email: 'a@b.com',
      telefone: null,
    });
    req.flush({});
  });

  it('update: PUT sem o campo cnpj', () => {
    const id = '3fa85f64-5717-4562-b3fc-2c963f66afa6';
    api.update(id, { razaoSocial: 'Acme', nomeFantasia: 'A', email: 'a@b.com', telefone: '(48) 3622-0000' }).subscribe();
    const req = http.expectOne({ method: 'PUT', url: `/api/client/client/${id}` });
    expect(req.request.body).toEqual({ razaoSocial: 'Acme', nomeFantasia: 'A', email: 'a@b.com', telefone: '(48) 3622-0000' });
    expect('cnpj' in req.request.body).toBe(false);
    req.flush({});
  });

  it('get e delete', () => {
    api.get('abc').subscribe();
    http.expectOne({ method: 'GET', url: '/api/client/client/abc' }).flush({});
    api.delete('abc').subscribe();
    http.expectOne({ method: 'DELETE', url: '/api/client/client/abc' }).flush(null, { status: 204, statusText: 'No Content' });
  });
});
