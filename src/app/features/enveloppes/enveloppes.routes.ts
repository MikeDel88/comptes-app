import { Routes } from '@angular/router';

export const ENVELOPPES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/enveloppe-list/enveloppe-list').then((m) => m.EnveloppeList),
  },
  {
    path: 'nouvelle',
    loadComponent: () =>
      import('./pages/enveloppe-form/enveloppe-form').then((m) => m.EnveloppeForm),
  },
  {
    path: ':id/modifier',
    loadComponent: () =>
      import('./pages/enveloppe-form/enveloppe-form').then((m) => m.EnveloppeForm),
  },
];
