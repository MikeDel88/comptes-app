import { Routes } from '@angular/router';

export const COMPTES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/compte-list/compte-list').then((m) => m.CompteList),
  },
  {
    path: 'nouveau',
    loadComponent: () => import('./pages/compte-form/compte-form').then((m) => m.CompteForm),
  },
  {
    path: ':id/modifier',
    loadComponent: () => import('./pages/compte-form/compte-form').then((m) => m.CompteForm),
  },
  {
    path: ':compteId/operations',
    loadChildren: () => import('../operations/operations.routes').then((m) => m.OPERATIONS_ROUTES),
  },
  {
    path: ':id',
    loadComponent: () => import('./pages/compte-detail/compte-detail').then((m) => m.CompteDetail),
  },
];
