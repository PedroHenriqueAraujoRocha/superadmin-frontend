import { Routes } from '@angular/router';

import { unsavedChangesGuard } from '../../shared/forms/unsaved-changes.guard';

export const USER_ROUTES: Routes = [
  {
    path: '',
    title: 'Usuários',
    loadComponent: () => import('./user-list.page').then((m) => m.UserListPage),
  },
  {
    path: 'novo',
    title: 'Novo usuário',
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./user-form.page').then((m) => m.UserFormPage),
  },
];
