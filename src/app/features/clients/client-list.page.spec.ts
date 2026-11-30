import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { ClientResponse, PageResponse } from '../../api/models';
import { byText, componentTestProviders, expectNoA11yViolations, settle } from '../../../testing/test-helpers';
import { ClientListPage } from './client-list.page';

function page(content: Partial<ClientResponse>[], totalElements = content.length): PageResponse<ClientResponse> {
  return {
    content: content.map((c, i) => ({
      id: `id-${i}`,
      razaoSocial: `Empresa ${i}`,
      cnpj: '11222333000181',
      email: `e${i}@x.com`,
      status: 'ATIVO',
      dataCadastro: '2026-01-01T12:00:00Z',
      dataAtualizacao: '2026-01-01T12:00:00Z',
      ...c,
    })),
    page: 0,
    size: 20,
    totalElements,
    totalPages: Math.ceil(totalElements / 20),
  };
}

describe('ClientListPage', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: componentTestProviders([{ path: 'clientes', component: ClientListPage }]),
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const expectList = (): TestRequest => http.expectOne((r) => r.url === '/api/client/client');

  it('lê página, tamanho e filtros da URL e mostra os clientes com CNPJ mascarado', async () => {
    const harness = await RouterTestingHarness.create('/clientes?page=1&size=50&status=ATIVO&nome=acme');
    const req = expectList();
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('size')).toBe('50');
    expect(req.request.params.get('status')).toBe('ATIVO');
    expect(req.request.params.get('nome')).toBe('acme');

    // Antes da resposta: Skeleton.
    expect(harness.routeNativeElement?.querySelector('app-skeleton-rows')).not.toBeNull();

    req.flush(page([{ razaoSocial: 'Acme LTDA' }], 57));
    await settle(harness.fixture);

    const text = harness.routeNativeElement?.textContent ?? '';
    expect(text).toContain('Acme LTDA');
    expect(text).toContain('11.222.333/0001-81');
    expect(text).toContain('Ativo');
    expect(text).toContain('de 57');
    await expectNoA11yViolations(harness.fixture);
  });

  it('busca por nome espera 300 ms e volta para a primeira página', async () => {
    const harness = await RouterTestingHarness.create('/clientes?page=2');
    expectList().flush(page([{}]));
    await settle(harness.fixture);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');

    vi.useFakeTimers();
    try {
      const input = harness.routeNativeElement!.querySelector<HTMLInputElement>('input[placeholder="Razão social ou nome fantasia"]')!;
      input.value = 'Pizz';
      input.dispatchEvent(new Event('input'));
      vi.advanceTimersByTime(299);
      expect(navigate).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(navigate).toHaveBeenCalledTimes(1);
      expect(navigate.mock.calls[0][1]?.queryParams).toEqual({ nome: 'Pizz', page: null });
    } finally {
      vi.useRealTimers();
    }
    await settle(harness.fixture);
    const req = expectList();
    expect(req.request.params.get('nome')).toBe('Pizz');
    expect(req.request.params.get('page')).toBe('0');
    req.flush(page([]));
  });

  it('sem registros e sem filtros: Estado_Vazio com "Cadastrar cliente"', async () => {
    const harness = await RouterTestingHarness.create('/clientes');
    expectList().flush(page([]));
    await settle(harness.fixture);
    expect(byText(harness.routeNativeElement!, 'a', 'Cadastrar cliente')).toBeTruthy();
  });

  it('sem registros com filtros: "Limpar filtros" remove os filtros da URL', async () => {
    const harness = await RouterTestingHarness.create('/clientes?status=INATIVO');
    expectList().flush(page([]));
    await settle(harness.fixture);

    byText<HTMLButtonElement>(harness.routeNativeElement!, 'button', 'Limpar filtros').click();
    await settle(harness.fixture);
    expect(TestBed.inject(Router).url).toBe('/clientes');
    expectList().flush(page([]));
  });

  it('erro na consulta: mensagem e "Tentar novamente"', async () => {
    const harness = await RouterTestingHarness.create('/clientes');
    expectList().error(new ProgressEvent('error'));
    await settle(harness.fixture);
    expect(harness.routeNativeElement?.textContent).toContain('Serviço de clientes indisponível');

    byText<HTMLButtonElement>(harness.routeNativeElement!, 'button', 'Tentar novamente').click();
    await settle(harness.fixture);
    expectList().flush(page([{}]));
  });
});
