import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { APP_CONFIG } from '../core/config/app-config';
import { toHttpParams } from '../shared/util/query-params';
import { CategoryDto, CategoryInput, ProductDto, ProductInput } from './models';

/** Monta o corpo de categoria só com os campos editáveis. */
function categoryBody(input: CategoryInput): CategoryInput {
  const body: CategoryInput = { nome: input.nome, descricao: input.descricao ?? null };
  if (input.status) body.status = input.status;
  return body;
}

/** Monta o corpo de produto só com os campos editáveis. */
function productBody(input: ProductInput): ProductInput {
  const body: ProductInput = {
    productIdentifier: input.productIdentifier,
    nome: input.nome,
    descricao: input.descricao,
    preco: input.preco,
    categoriaId: input.categoriaId,
  };
  if (input.status) body.status = input.status;
  return body;
}

/** Fachada HTTP do serviço product (produtos/planos e categorias). */
@Injectable({ providedIn: 'root' })
export class ProductApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(APP_CONFIG).productBaseUrl;

  // ------------------------------------------------------------------ produtos

  /** GET /products ou GET /products?categoriaId={id} (Requisitos 10.2 e 10.3). */
  listProducts(categoriaId?: number | null): Observable<ProductDto[]> {
    return this.http.get<ProductDto[]>(`${this.baseUrl}/products`, {
      params: toHttpParams({ categoriaId }),
    });
  }

  getProduct(id: number): Observable<ProductDto> {
    return this.http.get<ProductDto>(`${this.baseUrl}/products/${id}`);
  }

  createProduct(input: ProductInput): Observable<ProductDto> {
    return this.http.post<ProductDto>(`${this.baseUrl}/products`, productBody(input));
  }

  updateProduct(id: number, input: ProductInput): Observable<ProductDto> {
    return this.http.put<ProductDto>(`${this.baseUrl}/products/${id}`, productBody(input));
  }

  /** DELETE = inativação (o registro continua existindo com status INATIVO). */
  deleteProduct(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/products/${id}`);
  }

  // ---------------------------------------------------------------- categorias

  listCategories(): Observable<CategoryDto[]> {
    return this.http.get<CategoryDto[]>(`${this.baseUrl}/categories`);
  }

  getCategory(id: number): Observable<CategoryDto> {
    return this.http.get<CategoryDto>(`${this.baseUrl}/categories/${id}`);
  }

  createCategory(input: CategoryInput): Observable<CategoryDto> {
    return this.http.post<CategoryDto>(`${this.baseUrl}/categories`, categoryBody(input));
  }

  updateCategory(id: number, input: CategoryInput): Observable<CategoryDto> {
    return this.http.put<CategoryDto>(`${this.baseUrl}/categories/${id}`, categoryBody(input));
  }

  deleteCategory(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/categories/${id}`);
  }
}
