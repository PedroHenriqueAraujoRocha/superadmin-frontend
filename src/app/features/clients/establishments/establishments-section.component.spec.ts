import { OverlayContainer } from '@angular/cdk/overlay';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { Component } from '@angular/core';

import { byText, componentTestProviders, expectNoA11yViolations, settle } from '../../../../testing/test-helpers';
import { EstablishmentDto, ProductDto } from '../../../api/models';
import { EstablishmentsSectionComponent } from './establishments-section.component';

@Component({
  imports: [EstablishmentsSectionComponent],
  template: `<app-establishments-section clientId="c-1" [clientActive]="active" />`,
})
class HostComponent {
  active = true;
}

@Component({
  imports: [EstablishmentsSectionComponent],
  template: `<app-establishments-section clientId="c-1" [clientActive]="false" />`,
})
class InactiveClientHostComponent {}

const products: ProductDto[] = [
  { id: 1, productIdentifier: 'PLUS', nome: 'Plus', descricao: 'd', preco: 99.9, categoriaId: 1, categoriaNome: 'Pizzaria', status: 'ATIVO', criadoEm: '', atualizadoEm: '' },
  { id: 2, productIdentifier: 'BASIC', nome: 'Basic', descricao: 'd', preco: 49.9, categoriaId: 1, categoriaNome: 'Pizzaria', status: 'INATIVO', criadoEm: '', atualizadoEm: '' },
];

const est = (over: Partial<EstablishmentDto>): EstablishmentDto => ({
  id: 'e-1',
  clientId: 'c-1',
  nome: 'Loja Centro',
  cidade: 'Florianópolis',
  uf: 'SC',
  produtoId: 1,
  status: 'ATIVO',
  dataCadastro: '',
  dataAtualizacao: '',
  ...over,
});

describe('EstablishmentsSectionComponent', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let overlay: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: componentTestProviders([
        { path: 'host', component: HostComponent },
        { path: 'host-inativo', component: InactiveClientHostComponent },
      ]) });
    http = TestBed.inject(HttpTestingController);
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
  });

  afterEach(() => http.verify());

  const el = () => harness.routeNativeElement as HTMLElement;

  async function open(list: EstablishmentDto[], productList: ProductDto[] | 'erro' = products) {
    harness = await RouterTestingHarness.create('/host');
    http.expectOne('/api/client/client/c-1/establishments').flush(list);
    const req = http.expectOne('/api/product/products');
    if (productList === 'erro') req.error(new ProgressEvent('error'));
    else req.flush(productList);
    await settle(harness.fixture);
  }

  it('mostra cada estabelecimento com o produto que usa (categoria, plano e preço)', async () => {
    await open([est({}), est({ id: 'e-2', nome: 'Loja Norte', cidade: null, uf: null, produtoId: 2 })]);

    const text = (el().textContent ?? '').replace(/\u00a0/g, ' ');
    expect(text).toContain('Loja Centro');
    expect(text).toContain('Florianópolis / SC');
    expect(text).toContain('Pizzaria · PLUS · R$ 99,90');
    // Produto inativo é sinalizado.
    expect(text).toContain('Pizzaria · BASIC · R$ 49,90 (inativo)');
    expect(text).toContain('2 ativo(s) de 2');
    await expectNoA11yViolations(harness.fixture);
  });

  it('sem estabelecimentos: estado vazio com ação de cadastrar', async () => {
    await open([]);
    expect(el().textContent).toContain('Nenhum estabelecimento cadastrado');
    expect(byText(el(), 'a', 'Cadastrar estabelecimento').getAttribute('href')).toBe('/clientes/c-1/estabelecimentos/novo');
  });

  it('se os produtos não carregarem, ainda lista e mostra só o número do produto', async () => {
    await open([est({})], 'erro');
    expect(el().textContent).toContain('Produto #1');
    expect(el().textContent).toContain('Não foi possível carregar os produtos');
  });

  it('só estabelecimentos ativos têm "Editar" e "Inativar"', async () => {
    await open([est({}), est({ id: 'e-2', nome: 'Loja Velha', status: 'INATIVO' })]);
    expect(el().querySelector('[aria-label="Inativar Loja Centro"]')).not.toBeNull();
    expect(el().querySelector('[aria-label="Inativar Loja Velha"]')).toBeNull();
    expect(el().querySelector('[aria-label="Editar Loja Velha"]')).toBeNull();
    // O histórico fica disponível mesmo para inativos.
    expect(el().querySelector('[aria-label="Histórico de planos de Loja Velha"]')).not.toBeNull();
  });

  it('inativar: confirma, chama DELETE e atualiza o status', async () => {
    await open([est({})]);
    el().querySelector<HTMLButtonElement>('[aria-label="Inativar Loja Centro"]')!.click();
    await settle(harness.fixture);
    expect(overlay.textContent).toContain('O plano atual será encerrado no histórico');
    byText<HTMLButtonElement>(overlay, 'button', 'Inativar').click();
    await settle(harness.fixture);

    http.expectOne({ method: 'DELETE', url: '/api/client/client/c-1/establishments/e-1' }).flush(null, { status: 204, statusText: 'No Content' });
    await settle(harness.fixture);
    expect(el().querySelector('[aria-label="Inativar Loja Centro"]')).toBeNull();
    expect(overlay.textContent).toContain('Estabelecimento inativado');
  });

  it('histórico de planos: abre um diálogo com os períodos e marca o atual', async () => {
    await open([est({})]);
    el().querySelector<HTMLButtonElement>('[aria-label="Histórico de planos de Loja Centro"]')!.click();
    await settle(harness.fixture);

    http.expectOne('/api/client/client/c-1/establishments/e-1/plan-history').flush([
      { produtoId: 1, dataInicio: '2026-03-01T12:00:00Z', dataFim: null },
      { produtoId: 2, dataInicio: '2026-01-01T12:00:00Z', dataFim: '2026-03-01T12:00:00Z' },
    ]);
    await settle(harness.fixture);

    const rows = Array.from(overlay.querySelectorAll('tbody tr')).map((r) => (r.textContent ?? '').replace(/\s+/g, ' ').replace(/\u00a0/g, ' ').trim());
    expect(rows).toHaveLength(2);
    expect(rows[0]).toContain('Pizzaria · PLUS · R$ 99,90');
    expect(rows[0]).toContain('Atual');
    expect(rows[1]).toContain('(inativo)');
    expect(rows[1]).toMatch(/01\/01\/2026/);
  });

  it('cliente inativo: não oferece cadastrar novo estabelecimento', async () => {
    harness = await RouterTestingHarness.create('/host-inativo');
    http.expectOne('/api/client/client/c-1/establishments').flush([]);
    http.expectOne('/api/product/products').flush(products);
    await settle(harness.fixture);

    expect(el().textContent).toContain('Este cliente está inativo');
    expect(el().textContent).not.toContain('Novo estabelecimento');
    expect(el().textContent).not.toContain('Cadastrar estabelecimento');
  });
  it('erro ao carregar: mensagem e tentar novamente', async () => {
    harness = await RouterTestingHarness.create('/host');
    http.expectOne('/api/client/client/c-1/establishments').error(new ProgressEvent('error'));
    // A chamada de produtos é cancelada junto: o forkJoin desiste de tudo quando uma falha.
    expect(http.match('/api/product/products').every((r) => r.cancelled)).toBe(true);
    await settle(harness.fixture);
    expect(el().textContent).toContain('Serviço de clientes indisponível');

    byText<HTMLButtonElement>(el(), 'button', 'Tentar novamente').click();
    await settle(harness.fixture);
    http.expectOne('/api/client/client/c-1/establishments').flush([]);
    http.expectOne('/api/product/products').flush(products);
    await settle(harness.fixture);
    expect(el().textContent).toContain('Nenhum estabelecimento cadastrado');
  });});
