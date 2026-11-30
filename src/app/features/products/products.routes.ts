import { Routes } from '@angular/router';

import { unsavedChangesGuard } from '../../shared/forms/unsaved-changes.guard';

export const PRODUCT_ROUTES: Routes = [
  {
    path: '',
    title: 'Produtos/Planos',
    loadComponent: () => import('./product-list.page').then((m) => m.ProductListPage),
  },
  {
    path: 'novo',
    title: 'Novo produto',
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./product-form.page').then((m) => m.ProductFormPage),
  },
  {
    path: ':id/editar',
    title: 'Editar produto',
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./product-form.page').then((m) => m.ProductFormPage),
  },
];
