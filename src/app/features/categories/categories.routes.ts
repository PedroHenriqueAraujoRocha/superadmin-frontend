import { Routes } from '@angular/router';

import { unsavedChangesGuard } from '../../shared/forms/unsaved-changes.guard';

export const CATEGORY_ROUTES: Routes = [
  {
    path: '',
    title: 'Categorias',
    loadComponent: () => import('./category-list.page').then((m) => m.CategoryListPage),
  },
  {
    path: 'nova',
    title: 'Nova categoria',
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./category-form.page').then((m) => m.CategoryFormPage),
  },
  {
    path: ':id/editar',
    title: 'Editar categoria',
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./category-form.page').then((m) => m.CategoryFormPage),
  },
];
