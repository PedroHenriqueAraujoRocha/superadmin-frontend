import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { APP_CONFIG } from '../core/config/app-config';
import { normalizeCnpj } from '../shared/util/cnpj';
import { toHttpParams } from '../shared/util/query-params';
import {
  ClientQuery,
  ClientRequest,
  ClientResponse,
  ClientUpdateRequest,
  EstablishmentDto,
  EstablishmentInput,
  PageResponse,
  PlanHistoryEntry,
  ProductUsage,
} from './models';

/** O serviço client aceita no máximo 100 itens por página (Requisito 18.8). */
export const MAX_CLIENT_PAGE_SIZE = 100;

function emptyToNull(value: string | null | undefined): string | null {
  const text = (value ?? '').trim();
  return text === '' ? null : text;
}

/** Monta o corpo só com os campos editáveis; vazios viram null e a UF vai em maiúsculas. */
function establishmentBody(input: EstablishmentInput): EstablishmentInput {
  return {
    nome: input.nome.trim(),
    cidade: emptyToNull(input.cidade),
    uf: emptyToNull(input.uf)?.toUpperCase() ?? null,
    telefone: emptyToNull(input.telefone),
    produtoId: input.produtoId,
  };
}
/** Fachada HTTP do serviço client. */
@Injectable({ providedIn: 'root' })
export class ClientApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(APP_CONFIG).clientBaseUrl;

  /** GET /client?page=&size=&nome=&status= (parâmetros vazios são omitidos). */
  list(query: ClientQuery): Observable<PageResponse<ClientResponse>> {
    const size = Math.min(Math.max(Math.trunc(query.size) || 1, 1), MAX_CLIENT_PAGE_SIZE);
    const page = Math.max(Math.trunc(query.page) || 0, 0);
    return this.http.get<PageResponse<ClientResponse>>(`${this.baseUrl}/client`, {
      params: toHttpParams({ page, size, nome: query.nome, status: query.status }),
    });
  }

  get(id: string): Observable<ClientResponse> {
    return this.http.get<ClientResponse>(`${this.baseUrl}/client/${encodeURIComponent(id)}`);
  }

  /** POST /client com o CNPJ normalizado (Requisito 7.6). */
  create(request: ClientRequest): Observable<ClientResponse> {
    const body: ClientRequest = {
      razaoSocial: request.razaoSocial.trim(),
      nomeFantasia: emptyToNull(request.nomeFantasia),
      cnpj: normalizeCnpj(request.cnpj),
      email: request.email.trim(),
      telefone: emptyToNull(request.telefone),
    };
    return this.http.post<ClientResponse>(`${this.baseUrl}/client`, body);
  }

  /** PUT /client/{id} sem o campo CNPJ, que não pode ser alterado (Requisito 7.10). */
  update(id: string, request: ClientUpdateRequest): Observable<ClientResponse> {
    const body: ClientUpdateRequest = {
      razaoSocial: request.razaoSocial.trim(),
      nomeFantasia: emptyToNull(request.nomeFantasia),
      email: request.email.trim(),
      telefone: emptyToNull(request.telefone),
    };
    return this.http.put<ClientResponse>(`${this.baseUrl}/client/${encodeURIComponent(id)}`, body);
  }

  /** DELETE = inativação. */
  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/client/${encodeURIComponent(id)}`);
  }

  // ------------------------------------------------------------ estabelecimentos

  /** GET /client/{clientId}/establishments (todos, ordenados por nome). */
  listEstablishments(clientId: string): Observable<EstablishmentDto[]> {
    return this.http.get<EstablishmentDto[]>(this.establishmentsUrl(clientId));
  }

  getEstablishment(clientId: string, id: string): Observable<EstablishmentDto> {
    return this.http.get<EstablishmentDto>(`${this.establishmentsUrl(clientId)}/${encodeURIComponent(id)}`);
  }

  createEstablishment(clientId: string, input: EstablishmentInput): Observable<EstablishmentDto> {
    return this.http.post<EstablishmentDto>(this.establishmentsUrl(clientId), establishmentBody(input));
  }

  /** PUT: se o produto mudar, o serviço registra a troca no histórico de planos. */
  updateEstablishment(clientId: string, id: string, input: EstablishmentInput): Observable<EstablishmentDto> {
    return this.http.put<EstablishmentDto>(
      `${this.establishmentsUrl(clientId)}/${encodeURIComponent(id)}`,
      establishmentBody(input),
    );
  }

  /** DELETE = inativação (encerra o plano atual no histórico). */
  deleteEstablishment(clientId: string, id: string): Observable<void> {
    return this.http.delete<void>(`${this.establishmentsUrl(clientId)}/${encodeURIComponent(id)}`);
  }

  /** Histórico de planos, do mais recente para o mais antigo. */
  planHistory(clientId: string, id: string): Observable<PlanHistoryEntry[]> {
    return this.http.get<PlanHistoryEntry[]>(`${this.establishmentsUrl(clientId)}/${encodeURIComponent(id)}/plan-history`);
  }

  /** Estabelecimentos ATIVOS por produto, de todos os clientes (Dashboard e aviso ao inativar produto). */
  productUsage(): Observable<ProductUsage[]> {
    return this.http.get<ProductUsage[]>(`${this.baseUrl}/client/establishments/by-product`);
  }

  private establishmentsUrl(clientId: string): string {
    return `${this.baseUrl}/client/${encodeURIComponent(clientId)}/establishments`;
  }}
