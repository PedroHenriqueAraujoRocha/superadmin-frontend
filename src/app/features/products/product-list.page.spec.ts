import { OverlayContainer } from '@angular/cdk/overlay';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';

import { byText, componentTestProviders, expectNoA11yViolations, settle } from '../../../testing/test-helpers';
import { ProductDto } from '../../api/models';
import { ProductListPage } from './product-list.page';

const PRODUCTS: ProductDto[] = [
  { id: 1, productIdentifier: 'PLUS', nome: 'Plus Pizzaria', descricao: 'd', preco: 99.9, categoriaId: 1, categoriaNome: 'Pizzaria', status: 'ATIVO', criadoEm: '', atualizadoEm: '' },
  { id: 2, productIdentifier: 'BASIC', nome: 'Basic Pizzaria', descricao: 'd', preco: 49.9, categoriaId: 1, categoriaNome: 'Pizzaria', status: 'ATIVO', criadoEm: '', atualizadoEm: '' },
];

describe('ProductListPage: inativação com aviso de estabelecimentos', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let overlay: HTMLElement;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: componentTestProviders([{ path: 'produtos', component: ProductListPage }]) });
    http = TestBed.inject(HttpTestingController);
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
    harness = await RouterTestingHarness.create('/produtos');
    http.expectOne('/api/product/categories').flush([]);
    http.expectOne((r) => r.url === '/api/product/products').flush(PRODUCTS);
    await settle(harness.fixture);
  });

  afterEach(() => http.verify());

  const el = () => harness.routeNativeElement as HTMLElement;
  const usageUrl = '/api/client/client/establishments/by-product';

  async function clickInactivate(nome: string) {
    el().querySelector<HTMLButtonElement>(`button[aria-label="Inativar ${nome}"]`)!.click();
    await settle(harness.fixture);
  }

  it('mostra a lista sem violações de acessibilidade', async () => {
    expect(el().textContent).toContain('Plus Pizzaria');
    await expectNoA11yViolations(harness.fixture);
  });

  it('avisa quantos estabelecimentos ativos usam o produto, sem bloquear a inativação', async () => {
    await clickInactivate('Plus Pizzaria');
    http.expectOne(usageUrl).flush([
      { produtoId: 1, total: 3 },
      { produtoId: 2, total: 1 },
    ]);
    await settle(harness.fixture);

    expect(overlay.textContent).toContain('Deseja inativar o plano PLUS da categoria Pizzaria?');
    expect(overlay.textContent).toContain('3 estabelecimentos ativos usam este produto e continuarão vinculados a ele');

    byText<HTMLButtonElement>(overlay, 'button', 'Inativar').click();
    await settle(harness.fixture);
    http.expectOne({ method: 'DELETE', url: '/api/product/products/1' }).flush(null, { status: 204, statusText: 'No Content' });
    await settle(harness.fixture);
    expect(overlay.textContent).toContain('Produto inativado');
  });

  it('usa o singular quando é um só estabelecimento', async () => {
    await clickInactivate('Basic Pizzaria');
    http.expectOne(usageUrl).flush([{ produtoId: 2, total: 1 }]);
    await settle(harness.fixture);
    expect(overlay.textContent).toContain('1 estabelecimento ativo usa este produto e continuará vinculado a ele');
  });

  it('sem estabelecimentos usando o produto: mensagem normal, sem aviso', async () => {
    await clickInactivate('Plus Pizzaria');
    http.expectOne(usageUrl).flush([{ produtoId: 2, total: 5 }]);
    await settle(harness.fixture);
    expect(overlay.textContent).toContain('Deseja inativar o plano PLUS');
    expect(overlay.textContent).not.toContain('Atenção');
  });

  it('se o serviço de clientes não responder, a inativação segue normalmente, sem o aviso', async () => {
    await clickInactivate('Plus Pizzaria');
    http.expectOne(usageUrl).error(new ProgressEvent('error'));
    await settle(harness.fixture);
    expect(overlay.textContent).toContain('Deseja inativar o plano PLUS');
    expect(overlay.textContent).not.toContain('Atenção');
  });
});
