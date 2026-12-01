import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

import { ClientApi } from '../../api/client.api';
import { ClientResponse } from '../../api/models';
import { asNormalizedError } from '../../core/errors/normalized-error';
import { NotificationService } from '../../core/notifications/notification.service';
import { CnpjMaskPipe } from '../../shared/pipes/format.pipes';
import { openConfirmDialog } from '../../shared/ui/confirm-dialog.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { SkeletonRowsComponent } from '../../shared/ui/skeleton-rows.component';
import { StatusChipComponent } from '../../shared/ui/status-chip.component';
import { EstablishmentsSectionComponent } from './establishments/establishments-section.component';

/** Detalhe e inativação de Cliente (Requisito 8). */
@Component({
  selector: 'app-client-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    DatePipe,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    PageHeaderComponent,
    SkeletonRowsComponent,
    StatusChipComponent,
    CnpjMaskPipe,
    EstablishmentsSectionComponent,
  ],
  templateUrl: './client-detail.page.html',
  styles: `
    dl {
      display: grid;
      grid-template-columns: minmax(140px, max-content) minmax(0, 1fr);
      gap: 12px 24px;
      margin: 0;
    }
    dt {
      color: var(--mat-sys-on-surface-variant);
    }
    dd {
      margin: 0;
      overflow-wrap: anywhere;
    }
    @media (max-width: 599.98px) {
      dl {
        grid-template-columns: minmax(0, 1fr);
        gap: 4px;
      }
      dd {
        margin-bottom: 8px;
      }
    }
  `,
})
export class ClientDetailPage implements OnInit {
  readonly id = input.required<string>();

  private readonly api = inject(ClientApi);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  /** Seção de estabelecimentos; recarregada quando o cliente é inativado (os estabelecimentos são inativados junto). */
  private readonly establishments = viewChild(EstablishmentsSectionComponent);

  protected readonly client = signal<ClientResponse | null>(null);
  protected readonly loading = signal(true);
  protected readonly notFound = signal(false);
  protected readonly loadError = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.api
      .get(this.id())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (client) => {
          this.client.set(client);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          const e = asNormalizedError(error);
          // 404 e UUID inválido (400) significam "não existe" para o usuário (Requisito 8.3).
          if (e.status === 404 || e.status === 400) this.notFound.set(true);
          else this.loadError.set(e.message);
          this.loading.set(false);
        },
      });
  }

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
          this.client.set({ ...client, status: 'INATIVO' });
          this.establishments()?.reload();
        } else if ('error' in result) {
          this.notifications.error(asNormalizedError(result.error).message);
        }
      });
  }
}
