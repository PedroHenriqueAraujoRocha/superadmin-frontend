import fc from 'fast-check';

import { formatBrl, formatDecimalPtBr, parseBrl } from './money';

/** Remove o espaço não separável que o Intl coloca entre "R$" e o número. */
const plain = (s: string) => s.replace(/\u00a0/g, ' ');

describe('money', () => {
  it('formata em BRL com duas casas', () => {
    expect(plain(formatBrl(1234.56))).toBe('R$ 1.234,56');
    expect(plain(formatBrl(0))).toBe('R$ 0,00');
    expect(plain(formatBrl(99.9))).toBe('R$ 99,90');
    expect(formatBrl(null)).toBe('');
  });

  it('formata sem símbolo para o campo de preço', () => {
    expect(formatDecimalPtBr(1234.5)).toBe('1.234,50');
    expect(formatDecimalPtBr(undefined)).toBe('');
  });

  it('converte texto digitado', () => {
    expect(parseBrl('99,90')).toBe(99.9);
    expect(parseBrl('1.234,56')).toBe(1234.56);
    expect(parseBrl('1234,5')).toBe(1234.5);
    expect(parseBrl('R$ 10')).toBe(10);
    expect(parseBrl('12.5')).toBe(12.5);
    expect(parseBrl('1.234')).toBe(1234);
  });

  it('recusa texto inválido, negativo ou com mais de duas casas', () => {
    expect(parseBrl('')).toBeNull();
    expect(parseBrl(null)).toBeNull();
    expect(parseBrl('abc')).toBeNull();
    expect(parseBrl('-5')).toBeNull();
    expect(parseBrl('1,234')).toBeNull();
    expect(parseBrl('12.345,6.7')).toBeNull();
  });

  // Feature: superadmin-frontend, Property 3: Ida e volta do formatador monetário
  it('Propriedade 3: formatar e converter de volta devolve o valor de origem', () => {
    fc.assert(
      fc.property(fc.nat({ max: 100_000_000_000 }), (cents) => {
        const value = cents / 100;
        expect(parseBrl(formatBrl(value))).toBe(value);
      }),
      { numRuns: 100 },
    );
  });
});
