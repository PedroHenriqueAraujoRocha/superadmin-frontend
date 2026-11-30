import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { APP_CONFIG } from '../core/config/app-config';
import { normalizeCnpj } from '../shared/util/cnpj';
import { toHttpParams } from '../shared/util/query-params';
import { ClientQuery, ClientRequest, ClientResponse, ClientUpdateRequest, PageResponse } from './models';

/** O serviço client aceita no máximo 100 itens por página (Requisito 18.8). */
export const MAX_CLIENT_PAGE_SIZE = 100;

function emptyToNull(value: string | null | undefined): string | null {
  const text = (value ?? '').trim();
  return text === '' ? null : text;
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
}
