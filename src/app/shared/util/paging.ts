/** Tamanhos de página oferecidos nas listagens, com 20 como padrão (Requisito 6.3). */
export const PAGE_SIZES = [10, 20, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 20;

/** Espera após a última tecla antes de buscar (Requisito 6.4). */
export const SEARCH_DEBOUNCE_MS = 300;
