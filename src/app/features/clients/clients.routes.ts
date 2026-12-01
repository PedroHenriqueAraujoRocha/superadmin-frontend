import { Routes } from '@angular/router';

import { unsavedChangesGuard } from '../../shared/forms/unsaved-changes.guard';

export const CLIENT_ROUTES: Routes = [
  {
    path: '',
    title: 'Clientes',
    loadComponent: () => import('./client-list.page').then((m) => m.ClientListPage),
  },
  {
    path: 'novo',
    title: 'Novo cliente',
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./client-form.page').then((m) => m.ClientFormPage),
  },
  {
    path: ':id',
    title: 'Detalhe do cliente',
    loadComponent: () => import('./client-detail.page').then((m) => m.ClientDetailPage),
  },
  {
    path: ':id/editar',
    title: 'Editar cliente',
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./client-form.page').then((m) => m.ClientFormPage),
  },
  {
    path: ':id/estabelecimentos/novo',
    title: 'Novo estabelecimento',
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./establishments/establishment-form.page').then((m) => m.EstablishmentFormPage),
  },
  {
    path: ':id/estabelecimentos/:estabelecimentoId/editar',
    title: 'Editar estabelecimento',
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./establishments/establishment-form.page').then((m) => m.EstablishmentFormPage),
  },
];