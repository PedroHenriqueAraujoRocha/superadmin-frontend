import { OverlayContainer } from '@angular/cdk/overlay';
import { HttpTestingController } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { CategoryDto } from '../../api/models';
import { byText, componentTestProviders, expectNoA11yViolations, settle, typeInto } from '../../../testing/test-helpers';
import { ProductFormPage } from './product-form.page';

@Component({ template: 'lista' })
class StubList {}

const CATEGORIES: CategoryDto[] = [
  { id: 1, nome: 'Pizzaria', status: 'ATIVO', criadoEm: '', atualizadoEm: '' },
  { id: 2, nome: 'Sushi', status: 'INATIVO', criadoEm: '', atualizadoEm: '' },
  { id: 3, nome: 'Food Truck', status: 'ATIVO', criadoEm: '', atualizadoEm: '' },
];

describe('ProductFormPage', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let overlay: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: componentTestProviders([
        { path: 'produtos/novo', component: ProductFormPage },
        { path: 'produtos/:id/editar', component: ProductFormPage },
        { path: 'produtos', component: StubList },
      ]),
    });
    http = TestBed.inject(HttpTestingController);
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
  });

  afterEach(() => http.verify());

  const el = () => harness.routeNativeElement as HTMLElement;
  const field = (name: string) => el().querySelector<HTMLElement>(`[formcontrolname=${name}]`)!;

  /** Abre um mat-select e escolhe a opção pelo texto. */
  async function choose(name: string, option: string) {
    (field(name).querySelector('.mat-mdc-select-trigger') as HTMLElement).click();
    await settle(harness.fixture);
    byText(overlay, 'mat-option', option).click();
    await settle(harness.fixture);
  }

  async function openNew() {
    harness = await RouterTestingHarness.create('/produtos/novo');
    http.expectOne('/api/product/categories').flush(CATEGORIES);
    await settle(harness.fixture);
  }

  async function fillValid() {
    await choose('productIdentifier', 'PLUS');
    await choose('categoriaId', 'Pizzaria');
    typeInto(field('nome') as HTMLInputElement, 'Plano Plus Pizzaria');
    typeInto(field('descricao') as HTMLTextAreaElement, 'Cardápio digital');
    typeInto(field('preco') as HTMLInputElement, '1.234,56');
    await settle(harness.fixture);
  }

  it('lista só categorias ativas no campo Categoria', async () => {
    await openNew();
    (field('categoriaId').querySelector('.mat-mdc-select-trigger') as HTMLElement).click();
    await settle(harness.fixture);
    const options = Array.from(overlay.querySelectorAll('mat-option')).map((o) => o.textContent?.trim());
    expect(options).toEqual(['Food Truck', 'Pizzaria']);
  });

  it('cadastro: converte o preço com vírgula e envia só campos editáveis', async () => {
    await openNew();
    await fillValid();
    await expectNoA11yViolations(harness.fixture);
    byText<HTMLButtonElement>(el(), 'button', 'Salvar').click();
    await settle(harness.fixture);

    const req = http.expectOne({ method: 'POST', url: '/api/product/products' });
    expect(req.request.body).toEqual({
      productIdentifier: 'PLUS',
      nome: 'Plano Plus Pizzaria',
      descricao: 'Cardápio digital',
      preco: 1234.56,
      categoriaId: 1,
    });
    req.flush({}, { status: 201, statusText: 'Created' });
    await settle(harness.fixture);
    expect(TestBed.inject(Router).url).toBe('/produtos');
  });

  it('campos obrigatórios vazios não enviam', async () => {
    await openNew();
    byText<HTMLButtonElement>(el(), 'button', 'Salvar').click();
    await settle(harness.fixture);
    expect(el().textContent).toContain('Selecione o plano');
    expect(el().textContent).toContain('Informe o preço');
    http.expectNone({ method: 'POST', url: '/api/product/products' });
  });

  it('409: mostra "Já existe o plano X na categoria Y" em Plano e Categoria', async () => {
    await openNew();
    await fillValid();
    byText<HTMLButtonElement>(el(), 'button', 'Salvar').click();
    await settle(harness.fixture);
    http.expectOne({ method: 'POST', url: '/api/product/products' }).flush(
      { timestamp: 'x', status: 409, error: 'Conflict', path: '/products' },
      { status: 409, statusText: 'Conflict' },
    );
    await settle(harness.fixture);
    const errors = Array.from(el().querySelectorAll('mat-error')).map((e) => e.textContent?.trim());
    expect(errors.filter((e) => e === 'Já existe o plano PLUS na categoria Pizzaria')).toHaveLength(2);
  });

  it('404: avisa que a categoria não existe mais e recarrega as categorias', async () => {
    await openNew();
    await fillValid();
    byText<HTMLButtonElement>(el(), 'button', 'Salvar').click();
    await settle(harness.fixture);
    http.expectOne({ method: 'POST', url: '/api/product/products' }).flush(null, { status: 404, statusText: 'Not Found' });
    await settle(harness.fixture);
    expect(el().textContent).toContain('A categoria selecionada não existe mais');
    http.expectOne('/api/product/categories').flush(CATEGORIES);
  });

  it('edição com categoria atual inativa: avisa e exige outra categoria', async () => {
    harness = await RouterTestingHarness.create('/produtos/9/editar');
    http.expectOne('/api/product/products/9').flush({
      id: 9,
      productIdentifier: 'BASIC',
      nome: 'Basic Sushi',
      descricao: 'd',
      preco: 49.9,
      categoriaId: 2,
      categoriaNome: 'Sushi',
      status: 'ATIVO',
      criadoEm: '',
      atualizadoEm: '',
    });
    http.expectOne('/api/product/categories').flush(CATEGORIES);
    await settle(harness.fixture);

    expect(el().textContent).toContain('"Sushi", está inativa');
    expect((field('preco') as HTMLInputElement).value).toBe('49,90');
    byText<HTMLButtonElement>(el(), 'button', 'Salvar').click();
    await settle(harness.fixture);
    expect(el().textContent).toContain('Selecione uma categoria ativa');
    http.expectNone({ method: 'PUT', url: '/api/product/products/9' });
  });
});
