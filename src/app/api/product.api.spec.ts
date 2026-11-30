import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { CategoryInput, ProductInput } from './models';
import { ProductApi } from './product.api';

describe('ProductApi', () => {
  let api: ProductApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(ProductApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('listProducts sem categoria: GET /products sem parâmetros', () => {
    api.listProducts().subscribe();
    const req = http.expectOne((r) => r.url === '/api/product/products');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual([]);
    req.flush([]);
  });

  it('listProducts com categoria: GET /products?categoriaId=', () => {
    api.listProducts(3).subscribe();
    const req = http.expectOne((r) => r.url === '/api/product/products');
    expect(req.request.params.get('categoriaId')).toBe('3');
    req.flush([]);
  });

  it('getProduct, deleteProduct', () => {
    api.getProduct(5).subscribe();
    http.expectOne({ method: 'GET', url: '/api/product/products/5' }).flush({});
    api.deleteProduct(5).subscribe();
    http.expectOne({ method: 'DELETE', url: '/api/product/products/5' }).flush(null, { status: 204, statusText: 'No Content' });
  });

  it('createProduct e updateProduct enviam só campos editáveis', () => {
    const input = {
      productIdentifier: 'PLUS',
      nome: 'Plano Plus',
      descricao: 'Desc',
      preco: 99.9,
      categoriaId: 2,
      // Campos somente leitura que não devem ir para o servidor:
      id: 10,
      categoriaNome: 'Pizzaria',
      criadoEm: '2026-01-01T00:00:00',
    } as unknown as ProductInput;

    api.createProduct(input).subscribe();
    const post = http.expectOne({ method: 'POST', url: '/api/product/products' });
    expect(post.request.body).toEqual({ productIdentifier: 'PLUS', nome: 'Plano Plus', descricao: 'Desc', preco: 99.9, categoriaId: 2 });
    post.flush({});

    api.updateProduct(10, { ...input, status: 'INATIVO' }).subscribe();
    const put = http.expectOne({ method: 'PUT', url: '/api/product/products/10' });
    expect(put.request.body).toEqual({
      productIdentifier: 'PLUS',
      nome: 'Plano Plus',
      descricao: 'Desc',
      preco: 99.9,
      categoriaId: 2,
      status: 'INATIVO',
    });
    put.flush({});
  });

  it('categorias: listar, buscar, criar, editar e inativar', () => {
    api.listCategories().subscribe();
    http.expectOne({ method: 'GET', url: '/api/product/categories' }).flush([]);

    api.getCategory(1).subscribe();
    http.expectOne({ method: 'GET', url: '/api/product/categories/1' }).flush({});

    const input = { nome: 'Pizzaria', descricao: undefined, id: 1, atualizadoEm: 'x' } as unknown as CategoryInput;
    api.createCategory(input).subscribe();
    const post = http.expectOne({ method: 'POST', url: '/api/product/categories' });
    expect(post.request.body).toEqual({ nome: 'Pizzaria', descricao: null });
    post.flush({});

    api.updateCategory(1, { nome: 'Pizzaria', descricao: 'Italiana', status: 'ATIVO' }).subscribe();
    const put = http.expectOne({ method: 'PUT', url: '/api/product/categories/1' });
    expect(put.request.body).toEqual({ nome: 'Pizzaria', descricao: 'Italiana', status: 'ATIVO' });
    put.flush({});

    api.deleteCategory(1).subscribe();
    http.expectOne({ method: 'DELETE', url: '/api/product/categories/1' }).flush(null, { status: 204, statusText: 'No Content' });
  });
});
