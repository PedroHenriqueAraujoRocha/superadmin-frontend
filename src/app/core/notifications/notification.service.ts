import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

/**
 * Notificações (snackbars). O MatSnackBar já anuncia a mensagem em uma região
 * viva (aria-live) para leitores de tela (Requisito 16.5).
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly snackBar = inject(MatSnackBar);

  /** Sucesso: some sozinha após 4 segundos (Requisito 13.9). */
  success(message: string): void {
    this.snackBar.open(message, 'Fechar', {
      duration: 4000,
      panelClass: 'snackbar-success',
      politeness: 'polite',
    });
  }

  /** Erro: permanece até o usuário fechar (Requisito 13.8). */
  error(message: string): void {
    this.snackBar.open(message, 'Fechar', {
      panelClass: 'snackbar-error',
      politeness: 'assertive',
    });
  }

  /** Informação que permanece até ser fechada (ex.: sessão expirada). */
  info(message: string): void {
    this.snackBar.open(message, 'Fechar', { politeness: 'assertive' });
  }
}
