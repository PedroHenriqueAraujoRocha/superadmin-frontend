import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { Params, RouterLink } from '@angular/router';

import { LoadState } from '../../shared/util/load-state';

/**
 * Cartão de Indicador do Dashboard:
 * - carregando: Skeleton no lugar do número (Requisito 5.4);
 * - erro: "Indisponível" + "Tentar novamente" (Requisito 5.5);
 * - pronto: o número; se tiver `link`, o número leva à listagem filtrada (Requisito 5.8).
 */
@Component({
  selector: 'app-indicator-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatCardModule, MatButtonModule, RouterLink, DecimalPipe],
  template: `
    <mat-card appearance="outlined" class="indicator">
      <mat-card-content>
        <h3>{{ label() }}</h3>
        @switch (state().status) {
          @case ('loading') {
            <div class="value-skeleton" role="status"><span class="visually-hidden">Carregando {{ label() }}…</span></div>
          }
          @case ('error') {
            <div class="indicator__error" role="alert">
              <p>Indisponível no momento.</p>
              <button mat-button type="button" (click)="retry.emit()">Tentar novamente</button>
            </div>
          }
          @case ('ready') {
            @if (link()) {
              <a class="indicator__value" [routerLink]="link()" [queryParams]="queryParams()">
                {{ value() | number }}<span class="visually-hidden"> {{ label() }}. Ver lista</span>
              </a>
            } @else {
              <p class="indicator__value">{{ value() | number }}</p>
            }
          }
        }
      </mat-card-content>
    </mat-card>
  `,
  styles: `
    .indicator {
      height: 100%;
    }
    h3 {
      font: var(--mat-sys-title-small);
      color: var(--mat-sys-on-surface-variant);
      margin: 0 0 8px;
    }
    .indicator__value {
      display: inline-block;
      font: var(--mat-sys-display-small);
      margin: 0;
      color: var(--mat-sys-on-surface);
      text-decoration: none;
    }
    a.indicator__value {
      color: var(--mat-sys-primary);
      border-radius: 4px;
    }
    a.indicator__value:hover {
      text-decoration: underline;
    }
    .value-skeleton {
      height: 44px;
      width: 96px;
      border-radius: 6px;
      background: var(--mat-sys-surface-container-highest);
    }
    .indicator__error {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 4px;
    }
    .indicator__error p {
      margin: 0;
      color: var(--mat-sys-error);
    }
  `,
})
export class IndicatorCardComponent {
  readonly label = input.required<string>();
  readonly state = input.required<LoadState<number>>();
  readonly link = input<string>();
  readonly queryParams = input<Params>();
  readonly retry = output<void>();

  protected readonly value = computed(() => {
    const s = this.state();
    return s.status === 'ready' ? s.value : null;
  });
}
