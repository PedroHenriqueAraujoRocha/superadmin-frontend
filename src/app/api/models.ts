/**
 * Modelos de dados dos microsserviços (espelho do Anexo A da spec).
 * Campos marcados como "somente leitura" vêm do servidor e não são enviados em POST/PUT.
 */

export type Status = 'ATIVO' | 'INATIVO';
export type Plano = 'BASIC' | 'PLUS' | 'PREMIUM';

export const STATUSES: readonly Status[] = ['ATIVO', 'INATIVO'];
export const PLANOS: readonly Plano[] = ['BASIC', 'PLUS', 'PREMIUM'];

// ----------------------------------------------------------------- serviço product

export interface CategoryDto {
  readonly id: number;
  nome: string;
  descricao?: string | null;
  status?: Status;
  /** ISO LocalDateTime (sem fuso) */
  readonly criadoEm: string;
  readonly atualizadoEm: string;
}

/** Corpo de POST/PUT /categories (sem campos somente leitura). */
export interface CategoryInput {
  nome: string;
  descricao?: string | null;
  status?: Status;
}

export interface ProductDto {
  readonly id: number;
  productIdentifier: Plano;
  nome: string;
  descricao: string;
  /** maior ou igual a zero */
  preco: number;
  categoriaId: number;
  readonly categoriaNome: string;
  /** padrão ATIVO; nulo no PUT mantém o atual */
  status?: Status;
  readonly criadoEm: string;
  readonly atualizadoEm: string;
}

/** Corpo de POST/PUT /products (sem campos somente leitura). */
export interface ProductInput {
  productIdentifier: Plano;
  nome: string;
  descricao: string;
  preco: number;
  categoriaId: number;
  status?: Status;
}

// ----------------------------------------------------------------- serviço client

export interface ClientRequest {
  razaoSocial: string;
  nomeFantasia?: string | null;
  /** sempre enviado normalizado (sem máscara, maiúsculas) */
  cnpj: string;
  email: string;
  telefone?: string | null;
}

export type ClientUpdateRequest = Omit<ClientRequest, 'cnpj'>;

export interface ClientResponse {
  /** UUID */
  id: string;
  razaoSocial: string;
  nomeFantasia?: string | null;
  cnpj: string;
  email: string;
  telefone?: string | null;
  status: Status;
  /** ISO Instant (UTC) */
  dataCadastro: string;
  dataAtualizacao: string;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface ClientQuery {
  page: number;
  size: number;
  nome?: string;
  status?: Status;
}

// ----------------------------------------------------------------- serviço user

/** Usuário como as telas enxergam: nunca contém senha (Requisito 12.3). */
export interface UserModel {
  id?: number;
  username: string;
}

export interface NewUser {
  username: string;
  password: string;
}

// ------------------------------------------------------- estabelecimentos (serviço client)

/** Estabelecimento de um cliente. Usa um produto/plano do serviço product. */
export interface EstablishmentDto {
  id: string;
  clientId: string;
  nome: string;
  cidade?: string | null;
  uf?: string | null;
  telefone?: string | null;
  /** Produto/plano atual, no serviço product */
  produtoId: number;
  status: Status;
  dataCadastro: string;
  dataAtualizacao: string;
}

/** Corpo de POST/PUT de estabelecimento. Trocar o produto registra o histórico de planos. */
export interface EstablishmentInput {
  nome: string;
  cidade?: string | null;
  uf?: string | null;
  telefone?: string | null;
  produtoId: number;
}

/** Um período em que o estabelecimento usou um produto. `dataFim` nula = período atual. */
export interface PlanHistoryEntry {
  produtoId: number;
  dataInicio: string;
  dataFim: string | null;
}

/** Quantos estabelecimentos ativos usam um produto. */
export interface ProductUsage {
  produtoId: number;
  total: number;
}