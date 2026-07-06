import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadChildren: () => import('./features/accueil/accueil.routes').then((m) => m.ACCUEIL_ROUTES),
  },
  {
    path: 'comptes',
    loadChildren: () => import('./features/comptes/comptes.routes').then((m) => m.COMPTES_ROUTES),
  },
  {
    path: 'virements',
    loadChildren: () =>
      import('./features/virements/virements.routes').then((m) => m.VIREMENTS_ROUTES),
  },
  {
    path: 'budgets',
    loadChildren: () => import('./features/budgets/budgets.routes').then((m) => m.BUDGETS_ROUTES),
  },
  {
    path: 'abonnements',
    loadChildren: () =>
      import('./features/abonnements/abonnements.routes').then((m) => m.ABONNEMENTS_ROUTES),
  },
  {
    path: 'enveloppes',
    loadChildren: () =>
      import('./features/enveloppes/enveloppes.routes').then((m) => m.ENVELOPPES_ROUTES),
  },
];
