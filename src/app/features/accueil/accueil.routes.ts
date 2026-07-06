import { Routes } from '@angular/router';

export const ACCUEIL_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/accueil/accueil').then((m) => m.Accueil),
  },
];
