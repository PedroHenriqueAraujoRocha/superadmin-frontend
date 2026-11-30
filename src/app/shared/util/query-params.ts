import { HttpParams } from '@angular/common/http';

export type QueryValue = string | number | boolean | null | undefined;

/**
 * Monta HttpParams omitindo chaves vazias, nulas ou indefinidas.
 * Ex.: { page: 0, nome: '', status: undefined } -> "page=0"
 */
export function toHttpParams(values: Record<string, QueryValue>): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === null || value === undefined) continue;
    const text = String(value).trim();
    if (text === '') continue;
    params = params.set(key, text);
  }
  return params;
}

/** Versão para a URL do navegador: valores vazios viram `null`, e o Router remove a chave. */
export function toRouteQueryParams(values: Record<string, QueryValue>): Record<string, string | null> {
  const result: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(values)) {
    const text = value === null || value === undefined ? '' : String(value).trim();
    result[key] = text === '' ? null : text;
  }
  return result;
}

/** Lê um inteiro não negativo de um parâmetro de query, com valor padrão. */
export function readInt(value: string | null, fallback: number, allowed?: readonly number[]): number {
  const n = value === null ? NaN : Number(value);
  if (!Number.isInteger(n) || n < 0) return fallback;
  if (allowed && !allowed.includes(n)) return fallback;
  return n;
}
