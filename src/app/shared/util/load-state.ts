import { NormalizedError } from '../../core/errors/normalized-error';

/** Estado de um carregamento assíncrono, usado pelas telas para mostrar Skeleton, erro ou dados. */
export type LoadState<T> =
  | { status: 'loading' }
  | { status: 'ready'; value: T }
  | { status: 'error'; error: NormalizedError };

export const loading = <T>(): LoadState<T> => ({ status: 'loading' });
export const ready = <T>(value: T): LoadState<T> => ({ status: 'ready', value });
export const failed = <T>(error: NormalizedError): LoadState<T> => ({ status: 'error', error });

/** Valor carregado, ou null se ainda carregando/erro. */
export const valueOf = <T>(state: LoadState<T>): T | null => (state.status === 'ready' ? state.value : null);

/** Erro, ou null se não falhou. */
export const errorOf = <T>(state: LoadState<T>): NormalizedError | null => (state.status === 'error' ? state.error : null);
