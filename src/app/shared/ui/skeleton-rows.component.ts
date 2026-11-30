import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Skeleton: linhas cinzas no formato do conteúdo enquanto os dados carregam. */
@Component({
  selector: 'app-skeleton-rows',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="skeleton" role="status" aria-live="polite">
      <span class="visually-hidden">Carregando…</span>
      @for (row of rowList(); track row) {
        <div class="skeleton__row" aria-hidden="true">
          @for (col of colList(); track col) {
            <span class="skeleton__bar"></span>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .skeleton {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 8px 0;
    }
    .skeleton__row {
      display: flex;
      gap: 16px;
      padding: 8px 16px;
    }
    .skeleton__bar {
      flex: 1;
      height: 16px;
      border-radius: 4px;
      background: var(--mat-sys-surface-container-highest);
      animation: pulse 1.4s ease-in-out infinite;
    }
    @keyframes pulse {
      50% {
        opacity: 0.45;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .skeleton__bar {
        animation: none;
      }
    }
  `,
})
export class SkeletonRowsComponent {
  readonly rows = input(5);
  readonly columns = input(4);
  protected readonly rowList = computed(() => Array.from({ length: this.rows() }, (_, i) => i));
  protected readonly colList = computed(() => Array.from({ length: this.columns() }, (_, i) => i));
}
