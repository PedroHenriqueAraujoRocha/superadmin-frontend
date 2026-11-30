import { inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { CanDeactivateFn } from '@angular/router';
import { map } from 'rxjs';

import { openConfirmDialog } from '../ui/confirm-dialog.component';

/** Telas de formulário implementam esta interface para o guard saber se há alterações. */
export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
}

/**
 * Ao sair de um formulário alterado e não salvo, pergunta se o usuário quer
 * descartar as alterações (Requisito 14.2).
 */
export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = (component) => {
  if (!component?.hasUnsavedChanges()) return true;
  return openConfirmDialog(inject(MatDialog), {
    title: 'Descartar alterações?',
    message: 'Você tem alterações que ainda não foram salvas.',
    cancelLabel: 'Continuar editando',
    confirmLabel: 'Descartar alterações',
  }).pipe(map((result) => result?.confirmed === true));
};
