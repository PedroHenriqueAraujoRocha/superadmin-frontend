import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import fc from 'fast-check';

import { UserApi, toUserModel } from './user.api';

describe('UserApi', () => {
  let api: UserApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(UserApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('login: POST com username e password na query, sem corpo JSON, resposta em texto', () => {
    let token = '';
    api.login('admin', 's3nh@ forte').subscribe((t) => (token = t));

    const req = http.expectOne((r) => r.url === '/api/user/auth/login');
    expect(req.request.method).toBe('POST');
    expect(req.request.params.get('username')).toBe('admin');
    expect(req.request.params.get('password')).toBe('s3nh@ forte');
    expect(req.request.body).toBeNull();
    expect(req.request.responseType).toBe('text');
    req.flush('abc.def.ghi');
    expect(token).toBe('abc.def.ghi');
  });

  it('getByUsername: GET e descarta a senha', () => {
    let result: unknown;
    api.getByUsername('joão silva').subscribe((u) => (result = u));

    const req = http.expectOne('/api/user/usuarios/listar-por-nome/jo%C3%A3o%20silva');
    expect(req.request.method).toBe('GET');
    req.flush({ id: 7, username: 'joão silva', password: '$2a$10$hash' });
    expect(result).toEqual({ id: 7, username: 'joão silva' });
  });

  it('list: GET /usuarios sem senha', () => {
    let result: unknown;
    api.list().subscribe((u) => (result = u));
    http.expectOne({ method: 'GET', url: '/api/user/usuarios' }).flush([
      { id: 1, username: 'a', password: 'x' },
      { username: 'b' },
    ]);
    expect(result).toEqual([{ id: 1, username: 'a' }, { username: 'b' }]);
  });

  it('list: resposta que não é lista vira lista vazia', () => {
    let result: unknown;
    api.list().subscribe((u) => (result = u));
    http.expectOne('/api/user/usuarios').flush(null);
    expect(result).toEqual([]);
  });

  it('create: POST /usuarios com { username, password }', () => {
    api.create({ username: 'novo', password: 'segredo' }).subscribe();
    const req = http.expectOne({ method: 'POST', url: '/api/user/usuarios' });
    expect(req.request.body).toEqual({ username: 'novo', password: 'segredo' });
    req.flush(null, { status: 201, statusText: 'Created' });
  });

  // Feature: superadmin-frontend, Property 5: Ausência de senha nos modelos de usuário
  it('Propriedade 5: nenhum modelo entregue às telas contém senha', () => {
    const item = fc.record(
      {
        id: fc.integer(),
        username: fc.string(),
        password: fc.string(),
        senha: fc.string(),
        extra: fc.anything(),
      },
      { requiredKeys: ['username', 'password'] },
    );
    fc.assert(
      fc.property(fc.array(item), (items) => {
        const models = items.map(toUserModel);
        models.forEach((model, i) => {
          expect(model.username).toBe(items[i].username);
          expect(Object.keys(model).every((k) => k === 'id' || k === 'username')).toBe(true);
          expect('password' in model).toBe(false);
        });
      }),
      { numRuns: 100 },
    );
  });
});
