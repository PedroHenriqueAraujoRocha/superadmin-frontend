import { SERVICE_LABELS, ServiceName } from '../config/app-config';
import { NormalizedError } from './normalized-error';

/** Mensagens padrão por status (Requisito 13.5). */
export function defaultMessageFor(status: number): string {
  switch (status) {
    case 400:
      return 'Dados inválidos. Revise os campos destacados.';
    case 401:
      return 'Sua sessão expirou. Entre novamente.';
    case 403:
      return 'Você não tem permissão para esta ação.';
    case 404:
      return 'Registro não encontrado.';
    case 409:
      return 'A operação conflita com dados existentes.';
  }
  if (status >= 500) return 'Erro interno no serviço. Tente novamente mais tarde.';
  return 'Não foi possível concluir a operação. Tente novamente.';
}

function defaultTitleFor(status: number): string {
  switch (status) {
    case 0:
      return 'Serviço indisponível';
    case 400:
      return 'Dados inválidos';
    case 401:
      return 'Sessão expirada';
    case 403:
      return 'Acesso negado';
    case 404:
      return 'Não encontrado';
    case 409:
      return 'Conflito';
  }
  return status >= 500 ? 'Erro no serviço' : 'Erro';
}

export function unavailableMessage(service?: ServiceName): string {
  const name = service ? SERVICE_LABELS[service] : '';
  return `Serviço ${name ? name + ' ' : ''}indisponível. Tente novamente em instantes.`;
}

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
}

/** O corpo pode chegar como texto com JSON dentro (ex.: responseType 'text'). Tenta converter. */
function parseBody(body: unknown): unknown {
  if (typeof body !== 'string') return body;
  const text = body.trim();
  if (!text.startsWith('{')) return body;
  try {
    return JSON.parse(text);
  } catch {
    return body; // JSON malformado: segue como texto
  }
}

/** ProblemDetail (RFC 9457), usado pelo serviço client e pelo Gateway. */
function isProblemDetail(body: JsonObject): boolean {
  return 'detail' in body || ('title' in body && 'status' in body && !('timestamp' in body));
}

function toFieldErrors(value: unknown): Record<string, string> | undefined {
  if (!isObject(value)) return undefined;
  const result: Record<string, string> = {};
  for (const [field, message] of Object.entries(value)) {
    const text = nonEmptyString(message);
    if (text) result[field] = text;
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

/**
 * Normalizador_De_Erros (Requisito 13). Função pura: recebe status, corpo e serviço
 * e devolve sempre um NormalizedError com `message` não vazia e o mesmo `status`.
 *
 * Formatos reconhecidos:
 * 1. ProblemDetail (client/Gateway): usa `detail`, `title` e `errors`;
 * 2. Erro padrão do Spring (product): usa `message` se vier preenchido;
 * 3. Texto puro ou vazio (user): usa a mensagem padrão do status;
 * 4. Qualquer outra coisa (JSON malformado, formato desconhecido): mensagem padrão.
 * Sem resposta (status 0) ou 502/503/504: "Serviço X indisponível".
 */
export function normalizeError(status: number, body: unknown, service?: ServiceName): NormalizedError {
  const base = { status, service };

  if (status === 0 || status === 502 || status === 503 || status === 504) {
    return { ...base, title: 'Serviço indisponível', message: unavailableMessage(service) };
  }

  const parsed = parseBody(body);
  const fallback = defaultMessageFor(status);
  const fallbackTitle = defaultTitleFor(status);

  if (isObject(parsed)) {
    if (isProblemDetail(parsed)) {
      return {
        ...base,
        title: nonEmptyString(parsed['title']) ?? fallbackTitle,
        message: nonEmptyString(parsed['detail']) ?? fallback,
        fieldErrors: toFieldErrors(parsed['errors']),
      };
    }
    // Erro padrão do Spring: { timestamp, status, error, path, message? }
    return {
      ...base,
      // O campo `error` vem em inglês ("Not Found"), então o título usa o texto padrão em português.
      title: fallbackTitle,
      message: nonEmptyString(parsed['message']) ?? fallback,
    };
  }

  return { ...base, title: fallbackTitle, message: fallback };
}
