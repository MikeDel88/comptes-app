import { Routes } from '@angular/router';

export const VIREMENTS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/virement-list/virement-list').then((m) => m.VirementList),
  },
  {
    path: 'nouveau',
    loadComponent: () => import('./pages/virement-form/virement-form').then((m) => m.VirementForm),
  },
];
