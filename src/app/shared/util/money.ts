/**
 * Formatador_Monetário: converte números em texto BRL e texto digitado em número.
 */

const BRL = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const PLAIN = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 1234.5 -> "R$ 1.234,50" */
export function formatBrl(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '';
  return BRL.format(value);
}

/** 1234.5 -> "1.234,50" (sem o símbolo; usado para preencher o campo de preço). */
export function formatDecimalPtBr(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '';
  return PLAIN.format(value);
}

/**
 * Converte o texto digitado em número. Retorna `null` se o texto não for um valor válido.
 *
 * Regras (padrão brasileiro):
 * - a vírgula é o separador decimal e o ponto separa milhares: "1.234,56" -> 1234.56;
 * - sem vírgula, um único ponto seguido de 1 ou 2 dígitos é tratado como decimal: "12.5" -> 12.5;
 * - aceita o prefixo "R$" e espaços (inclusive o espaço não separável que o Intl gera).
 */
export function parseBrl(text: string | null | undefined): number | null {
  if (text === null || text === undefined) return null;
  const cleaned = text.replace(/R\$/gi, '').replace(/[\s\u00a0]/g, '');
  if (cleaned === '') return null;

  let normalized: string;
  if (/^\d{1,3}(\.\d{3})*(,\d{1,2})?$/.test(cleaned) || /^\d+(,\d{1,2})?$/.test(cleaned)) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (/^\d+\.\d{1,2}$/.test(cleaned)) {
    normalized = cleaned;
  } else {
    return null;
  }
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}
