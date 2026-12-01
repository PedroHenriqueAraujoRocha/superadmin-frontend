import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';

import { ClientApi } from '../../../api/client.api';
import { PlanHistoryEntry, ProductDto } from '../../../api/models';
import { asNormalizedError } from '../../../core/errors/normalized-error';
import { SkeletonRowsComponent } from '../../../shared/ui/skeleton-rows.component';
import { productLabel } from '../../../shared/util/product-label';

export interface PlanHistoryDialogData {
  clientId: string;
  establishmentId: string;
  establishmentName: string;
  products: ReadonlyMap<number, ProductDto>;
}

/**
 * Histórico de planos de um estabelecimento: cada linha é um período em que ele usou um produto.
 * O período em aberto (sem data de fim) é o plano atual.
 */
@Component({
  selector: 'app-plan-history-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule, MatButtonModule, DatePipe, SkeletonRowsComponent],
  template: `
    <h2 mat-dialog-title>Histórico de planos</h2>
    <mat-dialog-content>
      <p class="subtitle">{{ data.establishmentName }}</p>

      @if (loading()) {
        <app-skeleton-rows [rows]="3" [columns]="3" />
      } @else if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      } @else if (entries().length === 0) {
        <p>Nenhum período registrado.</p>
      } @else {
        <table class="history" aria-label="Histórico de planos">
          <thead>
            <tr>
              <th scope="col">Produto</th>
              <th scope="col">Início</th>
              <th scope="col">Fim</th>
            </tr>
          </thead>
          <tbody>
            @for (entry of entries(); track entry.dataInicio) {
              <tr>
                <td>{{ label(entry) }}</td>
                <td>{{ entry.dataInicio | date: 'dd/MM/yyyy HH:mm' }}</td>
                <td>{{ entry.dataFim ? (entry.dataFim | date: 'dd/MM/yyyy HH:mm') : 'Atual' }}</td>
              </tr>
            }
          </tbody>
        </table>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Fechar</button>
    </mat-dialog-actions>
  `,
  styles: `
    .subtitle {
      margin: 0 0 12px;
      color: var(--mat-sys-on-surface-variant);
    }
    .error {
      color: var(--mat-sys-error);
    }
    .history {
      width: 100%;
      border-collapse: collapse;
    }
    th,
    td {
      text-align: left;
      padding: 8px 12px 8px 0;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
    }
  `,
})
export class PlanHistoryDialogComponent implements OnInit {
  protected readonly data = inject<PlanHistoryDialogData>(MAT_DIALOG_DATA);
  private readonly api = inject(ClientApi);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly entries = signal<PlanHistoryEntry[]>([]);

  ngOnInit(): void {
    this.api
      .planHistory(this.data.clientId, this.data.establishmentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (entries) => {
          this.entries.set(entries);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(asNormalizedError(error).message);
          this.loading.set(false);
        },
      });
  }

  protected label(entry: PlanHistoryEntry): string {
    return productLabel(this.data.products.get(entry.produtoId), entry.produtoId);
  }
}
