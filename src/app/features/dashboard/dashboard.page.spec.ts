import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';

import { byText, componentTestProviders, expectNoA11yViolations, settle } from '../../../testing/test-helpers';
import { ProductDto } from '../../api/models';
import { DashboardPage } from './dashboard.page';

const product = (id: number, plano: ProductDto['productIdentifier'], status: 'ATIVO' | 'INATIVO' = 'ATIVO'): ProductDto => ({
  id,
  productIdentifier: plano,
  nome: plano,
  descricao: 'd',
  preco: 10,
  categoriaId: 1,
  categoriaNome: 'Pizzaria',
  status,
  criadoEm: '',
  atualizadoEm: '',
});

describe('DashboardPage', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: componentTestProviders([{ path: 'dashboard', component: DashboardPage }]) });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const el = () => harness.routeNativeElement as HTMLElement;
  const page = (total: number) => ({ content: [], page: 0, size: 1, totalElements: total, totalPages: total });

  /** Responde todas as chamadas do Dashboard. `usage` e `products` podem falhar com `null`. */
  async function open(usage: { produtoId: number; total: number }[] | null, products: ProductDto[] | null = []) {
    harness = await RouterTestingHarness.create('/dashboard');
    const clients = http.match((r) => r.url === '/api/client/client');
    expect(clients).toHaveLength(2);
    clients.forEach((r) => r.flush(page(r.request.params.get('status') === 'ATIVO' ? 5 : 2)));
    // GET /products é pedido pelo cartão de produtos e pelo de estabelecimentos.
    const productCalls = http.match('/api/product/products');
    expect(productCalls).toHaveLength(2);
    productCalls.forEach((r) => (products === null ? r.error(new ProgressEvent('error')) : r.flush(products)));
    http.expectOne('/api/product/categories').flush([]);
    const usageReq = http.expectOne('/api/client/client/establishments/by-product');
    if (usage === null) usageReq.error(new ProgressEvent('error'));
    else usageReq.flush(usage);
    await settle(harness.fixture);
  }

  const card = (label: string) => {
    const cards = Array.from(el().querySelectorAll('app-indicator-card'));
    const found = cards.find((c) => c.querySelector('h3')?.textContent?.trim() === label);
    if (!found) throw new Error(`Cartão "${label}" não encontrado`);
    return found as HTMLElement;
  };
  const value = (label: string) => card(label).querySelector('.indicator__value')?.textContent?.trim();

  it('soma os estabelecimentos ativos por plano, cruzando o uso por produto com o plano de cada produto', async () => {
    await open(
      [
        { produtoId: 1, total: 3 },
        { produtoId: 2, total: 4 },
        { produtoId: 3, total: 1 },
        // Produto que não existe mais na lista: não entra em nenhum plano.
        { produtoId: 99, total: 50 },
      ],
      [product(1, 'PLUS'), product(2, 'PLUS', 'INATIVO'), product(3, 'BASIC')],
    );

    expect(value('Estabelecimentos BASIC')).toBe('1');
    expect(value('Estabelecimentos PLUS')).toBe('7');
    expect(value('Estabelecimentos PREMIUM')).toBe('0');
    expect(value('Estabelecimentos ativos')).toBe('8');
    // Os outros indicadores seguem funcionando.
    expect(value('Clientes ativos')).toContain('5');
    await expectNoA11yViolations(harness.fixture);
  });

  it('se o serviço de clientes falhar, só os cartões de estabelecimentos mostram erro', async () => {
    await open(null, [product(1, 'PLUS')]);

    expect(card('Estabelecimentos ativos').textContent).toContain('Indisponível no momento');
    expect(card('Estabelecimentos PLUS').textContent).toContain('Indisponível no momento');
    expect(value('Produtos PLUS ativos')).toBe('1');
    expect(byText(card('Estabelecimentos ativos'), 'button', 'Tentar novamente')).toBeTruthy();
  });
});
