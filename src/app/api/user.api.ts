import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { APP_CONFIG } from '../core/config/app-config';
import { NewUser, UserModel } from './models';

/**
 * Remove qualquer campo de senha e mantém só o que as telas usam.
 * O serviço user devolve `password` em /usuarios/listar-por-nome (Requisitos 2.9 e 12.2).
 */
export function toUserModel(raw: unknown): UserModel {
  const value = (raw ?? {}) as Record<string, unknown>;
  const model: UserModel = { username: String(value['username'] ?? '') };
  if (typeof value['id'] === 'number') model.id = value['id'];
  return model;
}

/** Fachada HTTP do serviço user (autenticação e usuários). */
@Injectable({ providedIn: 'root' })
export class UserApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(APP_CONFIG).userBaseUrl;

  /**
   * POST /auth/login com username e password na query string e sem corpo JSON,
   * porque é assim que o serviço user recebe (Requisito 1.3). A resposta é o token em texto.
   */
  login(username: string, password: string): Observable<string> {
    const params = new HttpParams().set('username', username).set('password', password);
    return this.http.post(`${this.baseUrl}/auth/login`, null, { params, responseType: 'text' });
  }

  /** GET /usuarios/listar-por-nome/{username}: confirma a sessão após o login. */
  getByUsername(username: string, context?: HttpContext): Observable<UserModel> {
    return this.http
      .get<unknown>(`${this.baseUrl}/usuarios/listar-por-nome/${encodeURIComponent(username)}`, { context })
      .pipe(map(toUserModel));
  }

  /** GET /usuarios */
  list(): Observable<UserModel[]> {
    return this.http
      .get<unknown[]>(`${this.baseUrl}/usuarios`)
      .pipe(map((items) => (Array.isArray(items) ? items.map(toUserModel) : [])));
  }

  /** POST /usuarios com corpo { username, password }. Responde 201 sem corpo. */
  create(user: NewUser): Observable<void> {
    const body: NewUser = { username: user.username, password: user.password };
    return this.http.post<void>(`${this.baseUrl}/usuarios`, body);
  }
}
