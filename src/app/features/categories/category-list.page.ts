import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';

import { CategoryDto, Status } from '../../api/models';
import { ProductApi } from '../../api/product.api';
import { asNormalizedError } from '../../core/errors/normalized-error';
import { NotificationService } from '../../core/notifications/notification.service';
import { openConfirmDialog } from '../../shared/ui/confirm-dialog.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { SkeletonRowsComponent } from '../../shared/ui/skeleton-rows.component';
import { StatusChipComponent } from '../../shared/ui/status-chip.component';
import { injectIsMobile } from '../../shared/util/breakpoints';
import { LoadState, errorOf, failed, loading, ready, valueOf } from '../../shared/util/load-state';
import { matchesText, paginate } from '../../shared/util/local-list';
import { DEFAULT_PAGE_SIZE, PAGE_SIZES } from '../../shared/util/paging';

/** Mensagem do 409 ao inativar (Requisito 9.10). */
export interface InactivationBlocked {
  categoryId: number;
  message: string;
}

/** Listagem de Categorias (Requisito 9), com busca, filtro e paginação no navegador. */
@Component({
  selector: 'app-category-list-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    DatePipe,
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
  ],
  templateUrl: './category-list.page.html',
})
export class CategoryListPage {
  private readonly api = inject(ProductApi);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isMobile = injectIsMobile();
  protected readonly pageSizes = PAGE_SIZES;
  protected readonly columns = ['nome', 'descricao', 'status', 'atualizadoEm', 'acoes'];

  protected readonly state = signal<LoadState<CategoryDto[]>>(loading());
  protected readonly error = computed(() => errorOf(this.state()));
  protected readonly search = signal('');
  protected readonly status = signal<Status | ''>('');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal<number>(DEFAULT_PAGE_SIZE);
  protected readonly blocked = signal<InactivationBlocked | null>(null);

  protected readonly filtered = computed(() => {
    const list = valueOf(this.state()) ?? [];
    const search = this.search();
    const status = this.status();
    return list
      .filter((c) => matchesText(c.nome, search) && (!status || (c.status ?? 'ATIVO') === status))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  });

  protected readonly page = computed(() => paginate(this.filtered(), this.pageIndex(), this.pageSize()));
  protected readonly hasFilters = computed(() => !!this.search().trim() || !!this.status());
  protected readonly total = computed(() => (valueOf(this.state()) ?? []).length);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.state.set(loading());
    this.api
      .listCategories()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => this.state.set(ready(list)),
        error: (error: unknown) => this.state.set(failed(asNormalizedError(error))),
      });
  }

  protected setSearch(value: string): void {
    this.search.set(value);
    this.pageIndex.set(0);
  }

  protected setStatus(value: Status | ''): void {
    this.status.set(value);
    this.pageIndex.set(0);
  }

  protected clearFilters(): void {
    this.search.set('');
    this.status.set('');
    this.pageIndex.set(0);
  }

  protected onPage(event: PageEvent): void {
    this.pageIndex.set(event.pageSize !== this.pageSize() ? 0 : event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  /** Inativação com confirmação (Requisitos 9.7 a 9.10). */
  protected inactivate(category: CategoryDto): void {
    this.blocked.set(null);
    openConfirmDialog(this.dialog, {
      title: 'Inativar categoria',
      message: `Deseja inativar a categoria "${category.nome}"?`,
      confirmLabel: 'Inativar',
      action: () => this.api.deleteCategory(category.id),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (!result) return;
        if (result.confirmed) {
          this.notifications.success('Categoria inativada');
          this.state.update((s) =>
            s.status === 'ready' ? ready(s.value.map((c) => (c.id === category.id ? { ...c, status: 'INATIVO' as const } : c))) : s,
          );
          return;
        }
        if (!('error' in result)) return;
        const e = asNormalizedError(result.error);
        if (e.status === 409) {
          this.blocked.set({
            categoryId: category.id,
            message: `Não é possível inativar a categoria ${category.nome} porque existem produtos ativos vinculados. Inative ou mova esses produtos antes.`,
          });
        } else {
          this.notifications.error(e.message);
        }
      });
  }
}
