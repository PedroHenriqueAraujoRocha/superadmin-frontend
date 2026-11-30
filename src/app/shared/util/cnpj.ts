/**
 * Utilitários de CNPJ numérico e alfanumérico (IN RFB 2.229/2024).
 *
 * Formato: 12 posições alfanuméricas (A-Z, 0-9) seguidas de 2 dígitos verificadores
 * numéricos. Máscara: XX.XXX.XXX/XXXX-XX.
 *
 * A regra é a mesma do serviço client (CnpjUtils.java), para o painel recusar
 * antes de enviar exatamente o que o serviço recusaria.
 */

const CNPJ_LENGTH = 14;
const BASE_LENGTH = 12;
const NORMALIZED_PATTERN = /^[A-Z0-9]{12}[0-9]{2}$/;

/** Remove a máscara (. / - e espaços) e converte para maiúsculas. */
export function normalizeCnpj(value: string | null | undefined): string {
  return (value ?? '').replace(/[.\-/\s]/g, '').toUpperCase();
}

/**
 * Mantém só os caracteres aceitos em cada posição, enquanto o usuário digita:
 * letras e dígitos nas 12 primeiras posições e apenas dígitos nas 2 últimas.
 */
export function sanitizeCnpjInput(value: string | null | undefined): string {
  let result = '';
  for (const char of (value ?? '').toUpperCase()) {
    if (result.length >= CNPJ_LENGTH) break;
    const accepted = result.length < BASE_LENGTH ? /[A-Z0-9]/ : /[0-9]/;
    if (accepted.test(char)) result += char;
  }
  return result;
}

/** Aplica a máscara XX.XXX.XXX/XXXX-XX, inclusive em valores parciais (durante a digitação). */
export function maskCnpj(value: string | null | undefined): string {
  const v = sanitizeCnpjInput(value);
  let masked = v.slice(0, 2);
  if (v.length > 2) masked += '.' + v.slice(2, 5);
  if (v.length > 5) masked += '.' + v.slice(5, 8);
  if (v.length > 8) masked += '/' + v.slice(8, 12);
  if (v.length > 12) masked += '-' + v.slice(12, 14);
  return masked;
}

/**
 * Calcula um dígito verificador pelo módulo 11.
 * O valor de cada caractere é o código ASCII menos 48 ('0' = 0, 'A' = 17, ...),
 * com pesos de 2 a 9 aplicados da direita para a esquerda.
 */
function checkDigit(base: string): number {
  let sum = 0;
  let weight = 2;
  for (let i = base.length - 1; i >= 0; i--) {
    sum += (base.charCodeAt(i) - 48) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  const remainder = sum % 11;
  return remainder < 2 ? 0 : 11 - remainder;
}

/** Calcula os dois dígitos verificadores para as 12 primeiras posições. */
export function computeCnpjCheckDigits(base12: string): string {
  const first = checkDigit(base12);
  const second = checkDigit(base12 + first);
  return `${first}${second}`;
}

/** Valida formato e dígitos verificadores. Aceita valor com ou sem máscara. */
export function isValidCnpj(value: string | null | undefined): boolean {
  const cnpj = normalizeCnpj(value);
  if (!NORMALIZED_PATTERN.test(cnpj)) return false;
  // Sequências repetidas (00000000000000, 11111111111111...) passam no cálculo, mas são inválidas.
  if (new Set(cnpj).size === 1) return false;
  return cnpj.slice(BASE_LENGTH) === computeCnpjCheckDigits(cnpj.slice(0, BASE_LENGTH));
}
