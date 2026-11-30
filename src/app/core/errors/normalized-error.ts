import { ServiceName } from '../config/app-config';

/**
 * Estrutura única de erro do Painel (Erro_Normalizado).
 * Qualquer falha HTTP, de qualquer serviço, vira este formato.
 */
export interface NormalizedError {
  /** Status HTTP; 0 quando não houve resposta do servidor. */
  status: number;
  title: string;
  /** Mensagem pronta para mostrar ao usuário. Nunca é vazia. */
  message: string;
  /** Erros por campo (campo -> mensagem), quando o serviço informa. */
  fieldErrors?: Record<string, string>;
  service?: ServiceName;
}

/** Erro lançado pelos observables da Camada_API (o errorInterceptor converte HttpErrorResponse nele). */
export class ApiError extends Error implements NormalizedError {
  readonly status: number;
  readonly title: string;
  readonly fieldErrors?: Record<string, string>;
  readonly service?: ServiceName;

  constructor(error: NormalizedError) {
    super(error.message);
    this.name = 'ApiError';
    this.status = error.status;
    this.title = error.title;
    this.fieldErrors = error.fieldErrors;
    this.service = error.service;
  }
}

/** Converte qualquer erro em NormalizedError (útil em blocos `error:` das telas). */
export function asNormalizedError(error: unknown): NormalizedError {
  if (error instanceof ApiError) return error;
  return {
    status: 0,
    title: 'Erro inesperado',
    message: 'Ocorreu um erro inesperado. Tente novamente.',
  };
}
