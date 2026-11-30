import { OverlayContainer } from '@angular/cdk/overlay';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';

import { CategoryDto } from '../../api/models';
import { byText, componentTestProviders, expectNoA11yViolations, settle } from '../../../testing/test-helpers';
import { CategoryListPage } from './category-list.page';

const CATEGORIES: CategoryDto[] = [
  { id: 1, nome: 'Pizzaria', descricao: 'Italiana', status: 'ATIVO', criadoEm: '2026-01-01T10:00:00', atualizadoEm: '2026-01-02T10:00:00' },
  { id: 2, nome: 'Sushi', status: 'INATIVO', criadoEm: '2026-01-01T10:00:00', atualizadoEm: '2026-01-02T10:00:00' },
];

describe('CategoryListPage', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let overlay: HTMLElement;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: componentTestProviders([{ path: 'categorias', component: CategoryListPage }]) });
    http = TestBed.inject(HttpTestingController);
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
    harness = await RouterTestingHarness.create('/categorias');
    http.expectOne('/api/product/categories').flush(CATEGORIES);
    await settle(harness.fixture);
  });

  afterEach(() => http.verify());

  const el = () => harness.routeNativeElement as HTMLElement;

  async function confirmInactivation() {
    el().querySelector<HTMLButtonElement>('button[aria-label="Inativar Pizzaria"]')!.click();
    await settle(harness.fixture);
    expect(overlay.textContent).toContain('Deseja inativar a categoria "Pizzaria"?');
    byText<HTMLButtonElement>(overlay, 'button', 'Inativar').click();
    await settle(harness.fixture);
  }

  it('mostra as categorias, só oferece "Inativar" para as ativas e passa no axe', async () => {
    expect(el().textContent).toContain('Pizzaria');
    expect(el().textContent).toContain('Sushi');
    expect(el().querySelector('button[aria-label="Inativar Sushi"]')).toBeNull();
    await expectNoA11yViolations(harness.fixture);
  });

  it('409 na inativação: explica o motivo e oferece link para os produtos da categoria', async () => {
    await confirmInactivation();
    http
      .expectOne({ method: 'DELETE', url: '/api/product/categories/1' })
      .flush({ timestamp: 'x', status: 409, error: 'Conflict', path: '/categories/1' }, { status: 409, statusText: 'Conflict' });
    await settle(harness.fixture);

    const alert = el().querySelector('[role=alert]')!;
    expect(alert.textContent).toContain(
      'Não é possível inativar a categoria Pizzaria porque existem produtos ativos vinculados. Inative ou mova esses produtos antes.',
    );
    const link = alert.querySelector<HTMLAnchorElement>('a')!;
    expect(link.getAttribute('href')).toBe('/produtos?categoria=1');
    // O status continua Ativo.
    expect(el().querySelector('button[aria-label="Inativar Pizzaria"]')).not.toBeNull();
  });

  it('204 na inativação: atualiza o status para Inativo', async () => {
    await confirmInactivation();
    http.expectOne({ method: 'DELETE', url: '/api/product/categories/1' }).flush(null, { status: 204, statusText: 'No Content' });
    await settle(harness.fixture);
    expect(el().querySelector('button[aria-label="Inativar Pizzaria"]')).toBeNull();
    expect(overlay.textContent).toContain('Categoria inativada');
  });

  it('busca filtra no navegador sem nova requisição', async () => {
    const input = el().querySelector<HTMLInputElement>('.filters input')!;
    input.value = 'sus';
    input.dispatchEvent(new Event('input'));
    await settle(harness.fixture);
    expect(el().textContent).not.toContain('Pizzaria');
    expect(el().textContent).toContain('Sushi');
  });
});
