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
import { Subject, catchError, combineLatest, debounceTime, distinctUntilChanged, map, of, startWith, switchMap } from 'rxjs';

import { ClientApi } from '../../api/client.api';
import { ClientQuery, ClientResponse, PageResponse, Status } from '../../api/models';
import { asNormalizedError } from '../../core/errors/normalized-error';
import { NotificationService } from '../../core/notifications/notification.service';
import { CnpjMaskPipe } from '../../shared/pipes/format.pipes';
import { openConfirmDialog } from '../../shared/ui/confirm-dialog.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { SkeletonRowsComponent } from '../../shared/ui/skeleton-rows.component';
import { StatusChipComponent } from '../../shared/ui/status-chip.component';
import { injectIsMobile } from '../../shared/util/breakpoints';
import { LoadState, errorOf, failed, loading, ready, valueOf } from '../../shared/util/load-state';
import { DEFAULT_PAGE_SIZE, PAGE_SIZES, SEARCH_DEBOUNCE_MS } from '../../shared/util/paging';
import { readInt, toRouteQueryParams } from '../../shared/util/query-params';

/** Lê a consulta da URL. `page` começa em 0, como no serviço client. */
export function readClientQuery(params: ParamMap): ClientQuery {
  const status = params.get('status');
  return {
    page: readInt(params.get('page'), 0),
    size: readInt(params.get('size'), DEFAULT_PAGE_SIZE, PAGE_SIZES),
    nome: params.get('nome')?.trim() || undefined,
    status: status === 'ATIVO' || status === 'INATIVO' ? status : undefined,
  };
}

/**
 * Listagem de Clientes (Requisito 6), com paginação no servidor.
 * Página, tamanho e filtros ficam na URL, então recarregar ou compartilhar o link
 * reproduz a mesma consulta (Requisito 6.6).
 */
@Component({
  selector: 'app-client-list-page',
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
    CnpjMaskPipe,
  ],
  templateUrl: './client-list.page.html',
})
export class ClientListPage {
  private readonly api = inject(ClientApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isMobile = injectIsMobile();
  protected readonly pageSizes = PAGE_SIZES;
  protected readonly columns = ['razaoSocial', 'nomeFantasia', 'cnpj', 'email', 'status', 'acoes'];

  protected readonly query = toSignal(this.route.queryParamMap.pipe(map(readClientQuery)), {
    initialValue: readClientQuery(this.route.snapshot.queryParamMap),
  });
  protected readonly state = signal<LoadState<PageResponse<ClientResponse>>>(loading());
  protected readonly page = computed(() => valueOf(this.state()));
  protected readonly error = computed(() => errorOf(this.state()));

  protected readonly nomeControl = new FormControl(this.query().nome ?? '', { nonNullable: true });
  protected readonly statusControl = new FormControl<Status | ''>(this.query().status ?? '', { nonNullable: true });

  private readonly reload$ = new Subject<void>();

  constructor() {
    // Busca por nome: espera 300 ms sem digitação e volta para a primeira página (Requisito 6.4).
    this.nomeControl.valueChanges
      .pipe(debounceTime(SEARCH_DEBOUNCE_MS), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((nome) => this.navigate({ nome, page: null }));

    // Filtro de status: consulta na hora, também voltando à primeira página (Requisito 6.5).
    this.statusControl.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((status) => this.navigate({ status, page: null }));

    // Cada mudança na URL (ou "Tentar novamente") refaz a consulta; switchMap descarta respostas antigas.
    const query$ = this.route.queryParamMap.pipe(
      map(readClientQuery),
      distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
    );
    combineLatest([query$, this.reload$.pipe(startWith(undefined))])
      .pipe(
        switchMap(([query]) => {
          this.state.set(loading());
          return this.api.list(query).pipe(
            map((page) => ready(page)),
            catchError((error: unknown) => of(failed<PageResponse<ClientResponse>>(asNormalizedError(error)))),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((state) => this.state.set(state));

    // Mantém os campos de filtro em sincronia se a URL mudar por fora (ex.: botão Voltar).
    this.route.queryParamMap.pipe(map(readClientQuery), takeUntilDestroyed()).subscribe((q) => {
      if ((q.nome ?? '') !== this.nomeControl.value) this.nomeControl.setValue(q.nome ?? '', { emitEvent: false });
      if ((q.status ?? '') !== this.statusControl.value) this.statusControl.setValue(q.status ?? '', { emitEvent: false });
    });
  }

  protected hasFilters(): boolean {
    const q = this.query();
    return !!q.nome || !!q.status;
  }

  protected onPage(event: PageEvent): void {
    this.navigate({ page: event.pageSize !== this.query().size ? null : event.pageIndex, size: event.pageSize });
  }

  protected clearFilters(): void {
    this.nomeControl.setValue('', { emitEvent: false });
    this.statusControl.setValue('', { emitEvent: false });
    this.navigate({ nome: null, status: null, page: null });
  }

  protected retry(): void {
    this.reload$.next();
  }

  /** Inativação com confirmação (Requisitos 8.6 a 8.8). */
  protected inactivate(client: ClientResponse): void {
    openConfirmDialog(this.dialog, {
      title: 'Inativar cliente',
      message: `Deseja inativar o cliente "${client.razaoSocial}"? Os estabelecimentos dele também serão inativados e não é possível reativar depois.`,
      confirmLabel: 'Inativar',
      action: () => this.api.delete(client.id),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (!result) return;
        if (result.confirmed) {
          this.notifications.success('Cliente inativado');
          this.state.update((s) =>
            s.status === 'ready'
              ? ready({ ...s.value, content: s.value.content.map((c) => (c.id === client.id ? { ...c, status: 'INATIVO' } : c)) })
              : s,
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
