import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { Status } from '../../api/models';
import { StatusLabelPipe } from '../pipes/status-label.pipe';

/** Etiqueta de status: texto e cor distintos para Ativo e Inativo (Requisitos 6.11 e 17.3). */
@Component({
  selector: 'app-status-chip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StatusLabelPipe],
  template: `<span class="chip" [class.chip--inactive]="status() === 'INATIVO'">{{ status() | statusLabel }}</span>`,
  styles: `
    .chip {
      display: inline-block;
      padding: 2px 10px;
      border-radius: 999px;
      font: var(--mat-sys-label-medium);
      white-space: nowrap;
      background: light-dark(#c8e6c9, #1b5e20);
      color: light-dark(#0b3d0f, #e8f5e9);
    }
    .chip--inactive {
      background: var(--mat-sys-error-container);
      color: var(--mat-sys-on-error-container);
    }
  `,
})
export class StatusChipComponent {
  readonly status = input<Status | null | undefined>();
}
