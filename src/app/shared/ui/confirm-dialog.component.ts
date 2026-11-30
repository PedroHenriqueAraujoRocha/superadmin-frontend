import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Observable } from 'rxjs';

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** Ação executada ao confirmar. Enquanto roda, o botão de confirmação fica desabilitado. */
  action?: () => Observable<unknown>;
}

/** Resultado do diálogo: confirmado (e a ação deu certo), cancelado, ou a ação falhou. */
export type ConfirmDialogResult = { confirmed: true } | { confirmed: false } | { confirmed: false; error: unknown };

/**
 * Diálogo_De_Confirmação para ações destrutivas (Requisitos 14.3 a 14.5):
 * - foco inicial no botão de cancelar;
 * - botão destrutivo com cor de alerta;
 * - Esc fecha sem executar a ação;
 * - durante a ação, o botão de confirmar fica desabilitado (evita clique duplo).
 */
@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule, MatButtonModule, MatProgressSpinnerModule],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content>
      <p>{{ data.message }}</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" class="cancel-button" [disabled]="busy()" (click)="cancel()">
        {{ data.cancelLabel ?? 'Cancelar' }}
      </button>
      <button mat-flat-button type="button" class="danger-button" [disabled]="busy()" (click)="confirm()">
        @if (busy()) {
          <mat-spinner diameter="18" aria-label="Processando" />
        }
        {{ data.confirmLabel }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    mat-spinner {
      display: inline-block;
      margin-right: 8px;
      vertical-align: middle;
    }
  `,
})
export class ConfirmDialogComponent {
  protected readonly data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<ConfirmDialogComponent, ConfirmDialogResult>>(MatDialogRef);
  protected readonly busy = signal(false);

  protected cancel(): void {
    this.ref.close({ confirmed: false });
  }

  protected confirm(): void {
    if (!this.data.action) {
      this.ref.close({ confirmed: true });
      return;
    }
    this.busy.set(true);
    this.ref.disableClose = true;
    this.data.action().subscribe({
      complete: () => this.ref.close({ confirmed: true }),
      error: (error: unknown) => this.ref.close({ confirmed: false, error }),
    });
  }
}

/** Abre o diálogo com as opções de acessibilidade padrão. */
export function openConfirmDialog(dialog: MatDialog, data: ConfirmDialogData): Observable<ConfirmDialogResult | undefined> {
  return dialog
    .open<ConfirmDialogComponent, ConfirmDialogData, ConfirmDialogResult>(ConfirmDialogComponent, {
      data,
      autoFocus: '.cancel-button',
      restoreFocus: true,
      width: '480px',
      maxWidth: 'calc(100vw - 32px)',
      role: 'alertdialog',
      ariaLabel: data.title,
    })
    .afterClosed();
}
