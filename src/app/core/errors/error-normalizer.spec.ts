import fc from 'fast-check';

import { normalizeError } from './error-normalizer';
import { ApiError, asNormalizedError } from './normalized-error';

describe('normalizeError', () => {
  it('ProblemDetail: usa detail, title e errors', () => {
    const result = normalizeError(
      400,
      { title: 'Erro de validação', status: 400, detail: 'Dados inválidos', errors: { email: 'E-mail inválido', vazio: '' } },
      'client',
    );
    expect(result).toEqual({
      status: 400,
      service: 'client',
      title: 'Erro de validação',
      message: 'Dados inválidos',
      fieldErrors: { email: 'E-mail inválido' },
    });
  });

  it('ProblemDetail sem detail usa a mensagem padrão', () => {
    expect(normalizeError(409, { title: 'CNPJ já cadastrado', status: 409 }).message).toBe(
      'A operação conflita com dados existentes.',
    );
  });

  it('Erro padrão do Spring: usa message quando presente', () => {
    const body = { timestamp: '2026-01-01', status: 404, error: 'Not Found', path: '/x', message: 'Categoria não encontrada: 5' };
    const result = normalizeError(404, body, 'product');
    expect(result.message).toBe('Categoria não encontrada: 5');
    expect(result.title).toBe('Não encontrado');
  });

  it('Erro padrão do Spring sem message usa a mensagem padrão do status', () => {
    const body = { timestamp: '2026-01-01', status: 409, error: 'Conflict', path: '/x' };
    expect(normalizeError(409, body).message).toBe('A operação conflita com dados existentes.');
    expect(normalizeError(400, { ...body, message: '  ' }).message).toBe('Dados inválidos. Revise os campos destacados.');
  });

  it('texto puro, vazio ou JSON malformado usa a mensagem padrão', () => {
    expect(normalizeError(401, 'Usuário ou senha incorretos').message).toBe('Sua sessão expirou. Entre novamente.');
    expect(normalizeError(403, null).message).toBe('Você não tem permissão para esta ação.');
    expect(normalizeError(404, '').message).toBe('Registro não encontrado.');
    expect(normalizeError(500, '{"title": ').message).toBe('Erro interno no serviço. Tente novamente mais tarde.');
    expect(normalizeError(418, undefined).message).toBe('Não foi possível concluir a operação. Tente novamente.');
  });

  it('JSON dentro de texto é interpretado', () => {
    expect(normalizeError(400, '{"title":"x","status":400,"detail":"Detalhe"}').message).toBe('Detalhe');
  });

  it('sem resposta ou 502/503/504: serviço indisponível', () => {
    expect(normalizeError(0, null, 'client').message).toBe('Serviço de clientes indisponível. Tente novamente em instantes.');
    expect(normalizeError(503, { title: 'Serviço indisponível', status: 503, detail: 'x' }, 'product').message).toBe(
      'Serviço de produtos indisponível. Tente novamente em instantes.',
    );
    expect(normalizeError(502, '').message).toBe('Serviço indisponível. Tente novamente em instantes.');
    expect(normalizeError(504, '', 'user').status).toBe(504);
  });

  it('asNormalizedError mantém ApiError e converte o resto', () => {
    const api = new ApiError({ status: 404, title: 't', message: 'm' });
    expect(asNormalizedError(api)).toBe(api);
    expect(asNormalizedError(new Error('x')).message).not.toBe('');
  });

  // Feature: superadmin-frontend, Property 4: Totalidade do Normalizador_De_Erros
  it('Propriedade 4: para qualquer status 400-599 e corpo, mensagem não vazia e status preservado', () => {
    const body = fc.oneof(
      fc.constant(null),
      fc.constant(undefined),
      fc.string(),
      fc.json(),
      fc.jsonValue(),
      fc.record({ title: fc.string(), status: fc.integer(), detail: fc.string(), errors: fc.dictionary(fc.string(), fc.anything()) }, { requiredKeys: [] }),
      fc.record({ timestamp: fc.string(), status: fc.integer(), error: fc.string(), path: fc.string(), message: fc.anything() }, { requiredKeys: [] }),
      fc.anything(),
    );
    fc.assert(
      fc.property(fc.integer({ min: 400, max: 599 }), body, fc.constantFrom(undefined, 'user', 'product', 'client' as const), (status, b, service) => {
        const result = normalizeError(status, b, service);
        expect(result.status).toBe(status);
        expect(typeof result.message).toBe('string');
        expect(result.message.trim().length).toBeGreaterThan(0);
      }),
      { numRuns: 200 },
    );
  });
});
