import fc from 'fast-check';

import { computeCnpjCheckDigits, isValidCnpj, maskCnpj, normalizeCnpj, sanitizeCnpjInput } from './cnpj';

const ALNUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('');
const DIGITS = '0123456789'.split('');

/** 12 posições alfanuméricas, sem serem todas iguais (sequência repetida é inválida por regra). */
const base12 = fc
  .array(fc.constantFrom(...ALNUM), { minLength: 12, maxLength: 12 })
  .map((chars) => chars.join(''))
  .filter((b) => new Set(b).size > 1);

describe('cnpj', () => {
  it('normaliza removendo máscara e convertendo para maiúsculas', () => {
    expect(normalizeCnpj('12.abc.345/01de-35')).toBe('12ABC34501DE35');
    expect(normalizeCnpj(null)).toBe('');
  });

  it('aplica a máscara progressivamente', () => {
    expect(maskCnpj('11')).toBe('11');
    expect(maskCnpj('11222')).toBe('11.222');
    expect(maskCnpj('11222333')).toBe('11.222.333');
    expect(maskCnpj('112223330001')).toBe('11.222.333/0001');
    expect(maskCnpj('11222333000181')).toBe('11.222.333/0001-81');
  });

  it('aceita letras só nas 12 primeiras posições e limita a 14 caracteres', () => {
    expect(sanitizeCnpjInput('12abc34501deXY35999')).toBe('12ABC34501DE35');
  });

  it('valida CNPJs conhecidos (numérico e alfanumérico)', () => {
    expect(isValidCnpj('11.222.333/0001-81')).toBe(true);
    expect(isValidCnpj('12.ABC.345/01DE-35')).toBe(true);
  });

  it('recusa formato errado, DV errado e sequência repetida', () => {
    expect(isValidCnpj('11.222.333/0001-82')).toBe(false);
    expect(isValidCnpj('1122233300018')).toBe(false);
    expect(isValidCnpj('11.222.333/0001-8A')).toBe(false);
    expect(isValidCnpj('00000000000000')).toBe(false);
    expect(isValidCnpj('')).toBe(false);
  });

  // Feature: superadmin-frontend, Property 1: Ida e volta da máscara de CNPJ
  it('Propriedade 1: mascarar e normalizar devolve o CNPJ de origem', () => {
    fc.assert(
      fc.property(base12, fc.constantFrom(...DIGITS), fc.constantFrom(...DIGITS), (base, d1, d2) => {
        const cnpj = base + d1 + d2;
        expect(normalizeCnpj(maskCnpj(cnpj))).toBe(cnpj);
      }),
      { numRuns: 100 },
    );
  });

  // Feature: superadmin-frontend, Property 2: Validação de dígitos verificadores de CNPJ
  it('Propriedade 2: DV calculado é válido e qualquer DV alterado é inválido', () => {
    fc.assert(
      fc.property(base12, fc.integer({ min: 0, max: 1 }), fc.integer({ min: 1, max: 9 }), (base, position, delta) => {
        const dv = computeCnpjCheckDigits(base);
        expect(isValidCnpj(base + dv)).toBe(true);

        const digits = dv.split('').map(Number);
        digits[position] = (digits[position] + delta) % 10;
        expect(isValidCnpj(base + digits.join(''))).toBe(false);
      }),
      { numRuns: 100 },
    );
  });
});
