import { Routes } from '@angular/router';

export const ABONNEMENTS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/abonnement-list/abonnement-list').then((m) => m.AbonnementList),
  },
  {
    path: 'nouveau',
    loadComponent: () =>
      import('./pages/abonnement-form/abonnement-form').then((m) => m.AbonnementForm),
  },
  {
    path: ':id/modifier',
    loadComponent: () =>
      import('./pages/abonnement-form/abonnement-form').then((m) => m.AbonnementForm),
  },
];
