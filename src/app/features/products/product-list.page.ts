import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { Subject, catchError, combineLatest, debounceTime, distinctUntilChanged, map, of, startWith, switchMap, take } from 'rxjs';

import { CategoryDto, PLANOS, Plano, ProductDto, Status } from '../../api/models';
import { ClientApi } from '../../api/client.api';
import { ProductApi } from '../../api/product.api';
import { asNormalizedError } from '../../core/errors/normalized-error';
import { NotificationService } from '../../core/notifications/notification.service';
import { BrlPipe } from '../../shared/pipes/format.pipes';
import { openConfirmDialog } from '../../shared/ui/confirm-dialog.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { SkeletonRowsComponent } from '../../shared/ui/skeleton-rows.component';
import { StatusChipComponent } from '../../shared/ui/status-chip.component';
import { injectIsMobile } from '../../shared/util/breakpoints';
import { LoadState, errorOf, failed, loading, ready, valueOf } from '../../shared/util/load-state';
import { matchesText, paginate } from '../../shared/util/local-list';
import { DEFAULT_PAGE_SIZE, PAGE_SIZES, SEARCH_DEBOUNCE_MS } from '../../shared/util/paging';
import { toRouteQueryParams } from '../../shared/util/query-params';

export interface ProductFilters {
  categoria: number | null;
  plano: Plano | null;
  status: Status | null;
  busca: string;
}

/** Lê os filtros da URL (Requisito 10.5). */
export function readProductFilters(params: ParamMap): ProductFilters {
  const categoria = Number(params.get('categoria'));
  const plano = params.get('plano');
  const status = params.get('status');
  return {
    categoria: Number.isInteger(categoria) && categoria > 0 ? categoria : null,
    plano: PLANOS.includes(plano as Plano) ? (plano as Plano) : null,
    status: status === 'ATIVO' || status === 'INATIVO' ? status : null,
    busca: params.get('busca')?.trim() ?? '',
  };
}

const PLAN_ORDER: Record<Plano, number> = { BASIC: 0, PLUS: 1, PREMIUM: 2 };

/**
 * Listagem de Produtos/Planos (Requisito 10).
 * O filtro de Categoria consulta o servidor (?categoriaId=); Plano, status, busca e
 * paginação são aplicados no navegador sobre a resposta.
 */
@Component({
  selector: 'app-product-list-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    PageHeaderComponent,
    EmptyStateComponent,
    SkeletonRowsComponent,
    StatusChipComponent,
    BrlPipe,
  ],
  templateUrl: './product-list.page.html',
})
export class ProductListPage {
  private readonly api = inject(ProductApi);
  private readonly clientApi = inject(ClientApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isMobile = injectIsMobile();
  protected readonly planos = PLANOS;
  protected readonly pageSizes = PAGE_SIZES;
  protected readonly columns = ['plano', 'nome', 'categoria', 'preco', 'status', 'acoes'];

  protected readonly filters = toSignal(this.route.queryParamMap.pipe(map(readProductFilters)), {
    initialValue: readProductFilters(this.route.snapshot.queryParamMap),
  });
  protected readonly state = signal<LoadState<ProductDto[]>>(loading());
  protected readonly error = computed(() => errorOf(this.state()));
  protected readonly categories = signal<CategoryDto[]>([]);
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal<number>(DEFAULT_PAGE_SIZE);

  protected readonly categoriaControl = new FormControl<number | null>(this.filters().categoria);
  protected readonly planoControl = new FormControl<Plano | null>(this.filters().plano);
  protected readonly statusControl = new FormControl<Status | null>(this.filters().status);
  protected readonly buscaControl = new FormControl(this.filters().busca, { nonNullable: true });

  private readonly reload$ = new Subject<void>();

  protected readonly filtered = computed(() => {
    const { plano, status, busca } = this.filters();
    return (valueOf(this.state()) ?? [])
      .filter(
        (p) =>
          (!plano || p.productIdentifier === plano) &&
          (!status || (p.status ?? 'ATIVO') === status) &&
          matchesText(p.nome, busca),
      )
      .sort(
        (a, b) =>
          (a.categoriaNome ?? '').localeCompare(b.categoriaNome ?? '', 'pt-BR') ||
          PLAN_ORDER[a.productIdentifier] - PLAN_ORDER[b.productIdentifier],
      );
  });
  protected readonly page = computed(() => paginate(this.filtered(), this.pageIndex(), this.pageSize()));
  protected readonly hasFilters = computed(() => {
    const f = this.filters();
    return f.categoria !== null || f.plano !== null || f.status !== null || f.busca !== '';
  });

  constructor() {
    // Categorias para o filtro (todas, inclusive inativas, para achar produtos antigos).
    this.api
      .listCategories()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (list) => this.categories.set([...list].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))),
        error: () => this.categories.set([]),
      });

    // Só a categoria muda a consulta ao servidor.
    const categoria$ = this.route.queryParamMap.pipe(
      map((p) => readProductFilters(p).categoria),
      distinctUntilChanged(),
    );
    combineLatest([categoria$, this.reload$.pipe(startWith(undefined))])
      .pipe(
        switchMap(([categoria]) => {
          this.state.set(loading());
          return this.api.listProducts(categoria).pipe(
            map((list) => ready(list)),
            catchError((error: unknown) => of(failed<ProductDto[]>(asNormalizedError(error)))),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((state) => this.state.set(state));

    this.categoriaControl.valueChanges.pipe(takeUntilDestroyed()).subscribe((categoria) => this.navigate({ categoria }));
    this.planoControl.valueChanges.pipe(takeUntilDestroyed()).subscribe((plano) => this.navigate({ plano }));
    this.statusControl.valueChanges.pipe(takeUntilDestroyed()).subscribe((status) => this.navigate({ status }));
    this.buscaControl.valueChanges
      .pipe(debounceTime(SEARCH_DEBOUNCE_MS), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((busca) => this.navigate({ busca }));

    // Filtros mudaram: volta para a primeira página e sincroniza os campos com a URL.
    this.route.queryParamMap.pipe(map(readProductFilters), takeUntilDestroyed()).subscribe((f) => {
      this.pageIndex.set(0);
      this.categoriaControl.setValue(f.categoria, { emitEvent: false });
      this.planoControl.setValue(f.plano, { emitEvent: false });
      this.statusControl.setValue(f.status, { emitEvent: false });
      if (f.busca !== this.buscaControl.value) this.buscaControl.setValue(f.busca, { emitEvent: false });
    });
  }

  protected retry(): void {
    this.reload$.next();
  }

  protected onPage(event: PageEvent): void {
    this.pageIndex.set(event.pageSize !== this.pageSize() ? 0 : event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected clearFilters(): void {
    this.buscaControl.setValue('', { emitEvent: false });
    this.navigate({ categoria: null, plano: null, status: null, busca: null });
  }

  /**
   * Inativação com confirmação mostrando Plano e Categoria (Requisitos 11.10 a 11.12).
   * Antes de confirmar, avisa se há estabelecimentos ativos usando o produto. É só um aviso:
   * o serviço de produtos não conhece os clientes e não bloqueia a inativação.
   */
  protected inactivate(product: ProductDto): void {
    this.clientApi
      .productUsage()
      .pipe(
        take(1),
        // Se o serviço de clientes não responder, o aviso é omitido e a inativação segue normal.
        map((usage) => usage.find((u) => u.produtoId === product.id)?.total ?? 0),
        catchError(() => of(0)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((inUse) => this.confirmInactivation(product, inUse));
  }

  private confirmInactivation(product: ProductDto, inUse: number): void {
    const warning =
      inUse === 0
        ? ''
        : inUse === 1
          ? ' Atenção: 1 estabelecimento ativo usa este produto e continuará vinculado a ele.'
          : ` Atenção: ${inUse} estabelecimentos ativos usam este produto e continuarão vinculados a ele.`;
    openConfirmDialog(this.dialog, {
      title: 'Inativar produto',
      message: `Deseja inativar o plano ${product.productIdentifier} da categoria ${product.categoriaNome}?${warning}`,
      confirmLabel: 'Inativar',
      action: () => this.api.deleteProduct(product.id),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (!result) return;
        if (result.confirmed) {
          this.notifications.success('Produto inativado');
          this.state.update((s) =>
            s.status === 'ready' ? ready(s.value.map((p) => (p.id === product.id ? { ...p, status: 'INATIVO' as const } : p))) : s,
          );
        } else if ('error' in result) {
          this.notifications.error(asNormalizedError(result.error).message);
        }
      });
  }

  private navigate(params: Record<string, string | number | null>): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: toRouteQueryParams(params),
      queryParamsHandling: 'merge',
    });
  }
}
