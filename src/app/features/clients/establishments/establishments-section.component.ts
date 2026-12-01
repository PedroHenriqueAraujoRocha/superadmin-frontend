import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';

import { ClientApi } from '../../../api/client.api';
import { EstablishmentDto, ProductDto } from '../../../api/models';
import { ProductApi } from '../../../api/product.api';
import { asNormalizedError } from '../../../core/errors/normalized-error';
import { NotificationService } from '../../../core/notifications/notification.service';
import { openConfirmDialog } from '../../../shared/ui/confirm-dialog.component';
import { EmptyStateComponent } from '../../../shared/ui/empty-state.component';
import { SkeletonRowsComponent } from '../../../shared/ui/skeleton-rows.component';
import { StatusChipComponent } from '../../../shared/ui/status-chip.component';
import { injectIsMobile } from '../../../shared/util/breakpoints';
import { indexProducts, productLabel } from '../../../shared/util/product-label';
import { PlanHistoryDialogComponent, PlanHistoryDialogData } from './plan-history-dialog.component';

/**
 * Estabelecimentos de um cliente, na página de detalhe do cliente.
 * Cada estabelecimento mostra o produto/plano que usa hoje; o histórico de trocas
 * fica num diálogo. Os dados do produto vêm do serviço product e são cruzados pelo id.
 */
@Component({
  selector: 'app-establishments-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    EmptyStateComponent,
    SkeletonRowsComponent,
    StatusChipComponent,
  ],
  templateUrl: './establishments-section.component.html',
  styles: `
    .establishments {
      display: flex;
      flex-direction: column;
      gap: 16px;
      margin-top: 8px;
    }
    .establishments__header {
      display: flex;
      flex-wrap: wrap;
      gap: 12px 16px;
      align-items: center;
      justify-content: space-between;
    }
    h2 {
      font: var(--mat-sys-title-large);
      margin: 0;
    }
    .establishments__hint {
      margin: 4px 0 0;
      color: var(--mat-sys-on-surface-variant);
    }
  `,
})
export class EstablishmentsSectionComponent {
  readonly clientId = input.required<string>();
  /** Só clientes ativos aceitam novos estabelecimentos. */
  readonly clientActive = input(true);

  private readonly clientApi = inject(ClientApi);
  private readonly productApi = inject(ProductApi);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isMobile = injectIsMobile();
  protected readonly columns = ['nome', 'local', 'produto', 'status', 'acoes'];

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly establishments = signal<EstablishmentDto[]>([]);
  protected readonly products = signal<ReadonlyMap<number, ProductDto>>(new Map());
  /** Verdadeiro se não foi possível carregar os produtos (os rótulos mostram só o número). */
  protected readonly productsUnavailable = signal(false);

  protected readonly activeCount = computed(() => this.establishments().filter((e) => e.status === 'ATIVO').length);

  constructor() {
    // Recarrega quando o cliente muda (ex.: navegar de um cliente para outro).
    effect(() => {
      this.clientId();
      this.reload();
    });
  }

  /** Busca estabelecimentos e produtos. A falta dos produtos não impede de listar. */
  reload(): void {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      establishments: this.clientApi.listEstablishments(this.clientId()),
      products: this.productApi.listProducts().pipe(
        catchError(() => {
          this.productsUnavailable.set(true);
          return of<ProductDto[]>([]);
        }),
      ),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ establishments, products }) => {
          if (products.length > 0) this.productsUnavailable.set(false);
          this.establishments.set(establishments);
          this.products.set(indexProducts(products));
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(asNormalizedError(error).message);
          this.loading.set(false);
        },
      });
  }

  protected product(e: EstablishmentDto): string {
    return productLabel(this.products().get(e.produtoId), e.produtoId);
  }

  protected place(e: EstablishmentDto): string {
    return [e.cidade, e.uf].filter(Boolean).join(' / ') || '—';
  }

  protected history(e: EstablishmentDto): void {
    this.dialog.open<PlanHistoryDialogComponent, PlanHistoryDialogData>(PlanHistoryDialogComponent, {
      data: {
        clientId: this.clientId(),
        establishmentId: e.id,
        establishmentName: e.nome,
        products: this.products(),
      },
      width: '560px',
      maxWidth: 'calc(100vw - 32px)',
      restoreFocus: true,
    });
  }

  protected inactivate(e: EstablishmentDto): void {
    openConfirmDialog(this.dialog, {
      title: 'Inativar estabelecimento',
      message: `Deseja inativar o estabelecimento "${e.nome}"? O plano atual será encerrado no histórico.`,
      confirmLabel: 'Inativar',
      action: () => this.clientApi.deleteEstablishment(this.clientId(), e.id),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (!result) return;
        if (result.confirmed) {
          this.notifications.success('Estabelecimento inativado');
          this.establishments.update((list) => list.map((x) => (x.id === e.id ? { ...x, status: 'INATIVO' as const } : x)));
        } else if ('error' in result) {
          this.notifications.error(asNormalizedError(result.error).message);
        }
      });
  }
}
