/**
 * Utilitários para listas filtradas e paginadas no navegador. Os serviços product
 * e user devolvem a lista completa, sem paginação (dependência D12 da spec).
 */

/** Compara textos sem diferenciar maiúsculas e acentos ("Pizzaria" encontra "pizzária"). */
export function normalizeText(value: string | null | undefined): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function matchesText(value: string | null | undefined, search: string): boolean {
  const needle = normalizeText(search);
  return needle === '' || normalizeText(value).includes(needle);
}

/** Recorta a página pedida. Se a página não existir mais (lista encolheu), devolve a última. */
export function paginate<T>(items: readonly T[], pageIndex: number, pageSize: number): { items: T[]; pageIndex: number } {
  const lastPage = Math.max(Math.ceil(items.length / pageSize) - 1, 0);
  const index = Math.min(Math.max(pageIndex, 0), lastPage);
  return { items: items.slice(index * pageSize, index * pageSize + pageSize), pageIndex: index };
}
