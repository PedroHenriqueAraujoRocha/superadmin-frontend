import { Routes } from '@angular/router';

import { authGuard, guestGuard } from './core/auth/auth.guards';

/**
 * Rotas do Painel. Cada área é carregada sob demanda (lazy loading), então o
 * navegador só baixa o código de uma tela quando ela é aberta.
 */
export const routes: Routes = [
  {
    path: 'login',
    title: 'Entrar',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell.component').then((m) => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: 'Dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.page').then((m) => m.DashboardPage),
      },
      { path: 'clientes', loadChildren: () => import('./features/clients/clients.routes').then((m) => m.CLIENT_ROUTES) },
      { path: 'produtos', loadChildren: () => import('./features/products/products.routes').then((m) => m.PRODUCT_ROUTES) },
      {
        path: 'categorias',
        loadChildren: () => import('./features/categories/categories.routes').then((m) => m.CATEGORY_ROUTES),
      },
      { path: 'usuarios', loadChildren: () => import('./features/users/users.routes').then((m) => m.USER_ROUTES) },
      {
        path: '**',
        title: 'Página não encontrada',
        loadComponent: () => import('./layout/not-found.page').then((m) => m.NotFoundPage),
      },
    ],
  },
];
