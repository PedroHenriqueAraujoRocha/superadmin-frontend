import { OverlayContainer } from '@angular/cdk/overlay';
import { HttpTestingController } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { byText, componentTestProviders, expectNoA11yViolations, settle, typeInto } from '../../../../testing/test-helpers';
import { ClientResponse, EstablishmentDto, ProductDto } from '../../../api/models';
import { EstablishmentFormPage } from './establishment-form.page';

@Component({ template: 'detalhe' })
class StubDetail {}

const CLIENT_ID = 'c-1';

const client = (status: 'ATIVO' | 'INATIVO' = 'ATIVO'): ClientResponse => ({
  id: CLIENT_ID,
  razaoSocial: 'Acme Alimentos LTDA',
  nomeFantasia: 'Acme',
  cnpj: '11222333000181',
  email: 'a@acme.com',
  status,
  dataCadastro: '',
  dataAtualizacao: '',
});

const product = (id: number, plano: ProductDto['productIdentifier'], categoria: string, status: 'ATIVO' | 'INATIVO' = 'ATIVO', preco = 99.9): ProductDto => ({
  id,
  productIdentifier: plano,
  nome: `${plano} ${categoria}`,
  descricao: 'd',
  preco,
  categoriaId: 1,
  categoriaNome: categoria,
  status,
  criadoEm: '',
  atualizadoEm: '',
});

const PRODUCTS = [
  product(1, 'PLUS', 'Pizzaria'),
  product(2, 'BASIC', 'Pizzaria', 'ATIVO', 49.9),
  product(3, 'BASIC', 'Sushi', 'INATIVO'),
];

const establishment = (over: Partial<EstablishmentDto> = {}): EstablishmentDto => ({
  id: 'e-1',
  clientId: CLIENT_ID,
  nome: 'Loja Centro',
  cidade: 'Florianópolis',
  uf: 'SC',
  telefone: '(48) 3622-0000',
  produtoId: 1,
  status: 'ATIVO',
  dataCadastro: '',
  dataAtualizacao: '',
  ...over,
});

describe('EstablishmentFormPage', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let overlay: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: componentTestProviders([
        { path: 'clientes/:id/estabelecimentos/novo', component: EstablishmentFormPage },
        { path: 'clientes/:id/estabelecimentos/:estabelecimentoId/editar', component: EstablishmentFormPage },
        { path: 'clientes/:id', component: StubDetail },
      ]),
    });
    http = TestBed.inject(HttpTestingController);
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
  });

  afterEach(() => http.verify());

  const el = () => harness.routeNativeElement as HTMLElement;
  const field = (name: string) => el().querySelector<HTMLElement>(`[formcontrolname=${name}]`)!;
  const save = async () => {
    byText<HTMLButtonElement>(el(), 'button', 'Salvar').click();
    await settle(harness.fixture);
  };

  async function choose(name: string, option: string | RegExp) {
    (field(name).querySelector('.mat-mdc-select-trigger') as HTMLElement).click();
    await settle(harness.fixture);
    const options = Array.from(overlay.querySelectorAll('mat-option'));
    const target = options.find((o) => (typeof option === 'string' ? o.textContent?.trim() === option : option.test(o.textContent ?? '')));
    if (!target) throw new Error(`Opção "${option}" não encontrada: ${options.map((o) => o.textContent?.trim()).join(' | ')}`);
    (target as HTMLElement).click();
    await settle(harness.fixture);
  }

  async function openNew(clientStatus: 'ATIVO' | 'INATIVO' = 'ATIVO') {
    harness = await RouterTestingHarness.create(`/clientes/${CLIENT_ID}/estabelecimentos/novo`);
    http.expectOne(`/api/client/client/${CLIENT_ID}`).flush(client(clientStatus));
    http.expectOne('/api/product/products').flush(PRODUCTS);
    await settle(harness.fixture);
  }

  async function openEdit(est: EstablishmentDto = establishment()) {
    harness = await RouterTestingHarness.create(`/clientes/${CLIENT_ID}/estabelecimentos/${est.id}/editar`);
    http.expectOne(`/api/client/client/${CLIENT_ID}`).flush(client());
    http.expectOne(`/api/client/client/${CLIENT_ID}/establishments/${est.id}`).flush(est);
    http.expectOne('/api/product/products').flush(PRODUCTS);
    await settle(harness.fixture);
  }

  it('oferece só produtos ativos, agrupados por categoria', async () => {
    await openNew();
    (field('produtoId').querySelector('.mat-mdc-select-trigger') as HTMLElement).click();
    await settle(harness.fixture);

    const groups = Array.from(overlay.querySelectorAll('mat-optgroup')).map((g) => g.querySelector('.mat-mdc-optgroup-label')?.textContent?.trim());
    expect(groups).toEqual(['Pizzaria']);
    const options = Array.from(overlay.querySelectorAll('mat-option')).map((o) => o.textContent?.trim().replace(/\u00a0/g, ' '));
    // BASIC antes de PLUS dentro da categoria; o produto inativo (Sushi) não aparece.
    expect(options).toEqual(['BASIC · R$ 49,90 · BASIC Pizzaria', 'PLUS · R$ 99,90 · PLUS Pizzaria']);
  });

  it('cadastro: envia o estabelecimento com o produto escolhido e volta ao cliente', async () => {
    await openNew();
    typeInto(field('nome') as HTMLInputElement, ' Loja Centro ');
    typeInto(field('cidade') as HTMLInputElement, 'Florianópolis');
    await choose('uf', 'SC');
    await choose('produtoId', /PLUS/);
    await expectNoA11yViolations(harness.fixture);
    await save();

    const req = http.expectOne({ method: 'POST', url: `/api/client/client/${CLIENT_ID}/establishments` });
    expect(req.request.body).toEqual({ nome: 'Loja Centro', cidade: 'Florianópolis', uf: 'SC', telefone: null, produtoId: 1 });
    req.flush(establishment(), { status: 201, statusText: 'Created' });
    await settle(harness.fixture);
    expect(TestBed.inject(Router).url).toBe(`/clientes/${CLIENT_ID}`);
  });

  it('nome e produto obrigatórios: mostra as mensagens e não envia', async () => {
    await openNew();
    await save();
    expect(el().textContent).toContain('Informe o nome');
    expect(el().textContent).toContain('Selecione o produto');
    http.expectNone(() => true);
  });

  it('telefone inválido é recusado antes de enviar', async () => {
    await openNew();
    typeInto(field('nome') as HTMLInputElement, 'Loja');
    typeInto(field('telefone') as HTMLInputElement, 'abc');
    await choose('produtoId', /PLUS/);
    await save();
    expect(el().textContent).toContain('Use apenas dígitos, espaços e + ( ) -');
    http.expectNone(() => true);
  });

  it('cliente inativo: não deixa cadastrar', async () => {
    await openNew('INATIVO');
    expect(el().textContent).toContain('Cliente inativo');
    expect(el().querySelector('form')).toBeNull();
  });

  it('400 com errors do servidor: mostra a mensagem no campo', async () => {
    await openNew();
    typeInto(field('nome') as HTMLInputElement, 'Loja');
    await choose('produtoId', /PLUS/);
    await save();
    http.expectOne({ method: 'POST', url: `/api/client/client/${CLIENT_ID}/establishments` }).flush(
      { title: 'Erro de validação', status: 400, detail: 'Dados inválidos', errors: { nome: 'Nome já usado' } },
      { status: 400, statusText: 'Bad Request' },
    );
    await settle(harness.fixture);
    expect(el().textContent).toContain('Nome já usado');
  });

  it('edição: carrega os dados e avisa que trocar o plano será registrado no histórico', async () => {
    await openEdit();
    expect((field('nome') as HTMLInputElement).value).toBe('Loja Centro');
    expect(el().textContent).not.toContain('será registrada no histórico');

    await choose('produtoId', /BASIC/);
    expect(el().textContent).toContain('A troca de plano será registrada no histórico');

    await save();
    const req = http.expectOne({ method: 'PUT', url: `/api/client/client/${CLIENT_ID}/establishments/e-1` });
    expect(req.request.body.produtoId).toBe(2);
    req.flush(establishment({ produtoId: 2 }));
    await settle(harness.fixture);
    expect(TestBed.inject(Router).url).toBe(`/clientes/${CLIENT_ID}`);
  });

  it('edição com produto atual inativo: avisa e permite mantê-lo', async () => {
    await openEdit(establishment({ produtoId: 3 }));
    expect(el().textContent).toContain('está inativo');
    // Sem trocar o produto, o formulário é válido e salva.
    await save();
    const req = http.expectOne({ method: 'PUT', url: `/api/client/client/${CLIENT_ID}/establishments/e-1` });
    expect(req.request.body.produtoId).toBe(3);
    req.flush(establishment({ produtoId: 3 }));
  });

  it('estabelecimento inativo não pode ser editado', async () => {
    await openEdit(establishment({ status: 'INATIVO' }));
    expect(el().textContent).toContain('Estabelecimento inativo não pode ser alterado');
    expect(el().querySelector('form')).toBeNull();
  });

  it('se os produtos não carregarem, avisa e oferece tentar de novo', async () => {
    harness = await RouterTestingHarness.create(`/clientes/${CLIENT_ID}/estabelecimentos/novo`);
    http.expectOne(`/api/client/client/${CLIENT_ID}`).flush(client());
    http.expectOne('/api/product/products').error(new ProgressEvent('error'));
    await settle(harness.fixture);
    expect(el().textContent).toContain('Não foi possível carregar os produtos');

    byText<HTMLButtonElement>(el(), 'button', 'Tentar novamente').click();
    await settle(harness.fixture);
    http.expectOne('/api/product/products').flush(PRODUCTS);
    await settle(harness.fixture);
    expect(el().textContent).not.toContain('Não foi possível carregar os produtos');
  });
});
