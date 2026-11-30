import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, WritableSignal, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { Observable, map } from 'rxjs';

import { ClientApi } from '../../api/client.api';
import { PLANOS, Plano, Status } from '../../api/models';
import { ProductApi } from '../../api/product.api';
import { asNormalizedError } from '../../core/errors/normalized-error';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { LoadState, failed, loading, ready } from '../../shared/util/load-state';
import { IndicatorCardComponent } from './indicator-card.component';

type IndicatorKey = 'clientsActive' | 'clientsInactive' | 'products' | 'categories';

/**
 * Dashboard (Requisito 5): números derivados das listagens existentes.
 * Cada Indicador carrega de forma independente; se um falhar, os outros continuam.
 */
@Component({
  selector: 'app-dashboard-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeaderComponent, IndicatorCardComponent, MatButtonModule, MatIconModule, RouterLink, DatePipe],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
})
export class DashboardPage {
  private readonly clientApi = inject(ClientApi);
  private readonly productApi = inject(ProductApi);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly planos = PLANOS;
  protected readonly clientsActive = signal<LoadState<number>>(loading());
  protected readonly clientsInactive = signal<LoadState<number>>(loading());
  protected readonly productsByPlan = signal<LoadState<Record<Plano, number>>>(loading());
  protected readonly categoriesActive = signal<LoadState<number>>(loading());
  protected readonly lastUpdated = signal<Date | null>(null);

  constructor() {
    this.refreshAll();
  }

  /** Ação "Atualizar" (Requisito 5.7). */
  protected refreshAll(): void {
    this.load('clientsActive');
    this.load('clientsInactive');
    this.load('products');
    this.load('categories');
    this.lastUpdated.set(new Date());
  }

  /** Quantidade de produtos ativos de um plano, no formato que o cartão espera. */
  protected productCount(plano: Plano): LoadState<number> {
    const state = this.productsByPlan();
    return state.status === 'ready' ? ready(state.value[plano]) : state;
  }

  /** Carrega (ou recarrega, em "Tentar novamente") um Indicador. */
  protected load(key: IndicatorKey): void {
    switch (key) {
      case 'clientsActive':
        return this.run(this.countClients('ATIVO'), this.clientsActive);
      case 'clientsInactive':
        return this.run(this.countClients('INATIVO'), this.clientsInactive);
      case 'products':
        // Produtos ativos por plano, calculados a partir de GET /products (Requisito 5.3).
        return this.run(
          this.productApi.listProducts().pipe(
            map((products) => {
              const counts: Record<Plano, number> = { BASIC: 0, PLUS: 0, PREMIUM: 0 };
              for (const p of products) {
                if (p.status !== 'INATIVO' && p.productIdentifier in counts) counts[p.productIdentifier]++;
              }
              return counts;
            }),
          ),
          this.productsByPlan,
        );
      case 'categories':
        return this.run(
          this.productApi.listCategories().pipe(map((list) => list.filter((c) => c.status !== 'INATIVO').length)),
          this.categoriesActive,
        );
    }
  }

  /** Total vem de `totalElements`, pedindo só 1 item (Requisito 5.2). */
  private countClients(status: Status): Observable<number> {
    return this.clientApi.list({ page: 0, size: 1, status }).pipe(map((page) => page.totalElements));
  }

  private run<T>(source: Observable<T>, target: WritableSignal<LoadState<T>>): void {
    target.set(loading());
    source.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (value) => target.set(ready(value)),
      error: (error: unknown) => target.set(failed(asNormalizedError(error))),
    });
  }
}
