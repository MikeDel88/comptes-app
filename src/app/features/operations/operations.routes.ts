import { Routes } from '@angular/router';

export const OPERATIONS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/operation-list/operation-list').then((m) => m.OperationList),
  },
  {
    path: 'nouvelle',
    loadComponent: () =>
      import('./pages/operation-form/operation-form').then((m) => m.OperationForm),
  },
  {
    path: ':operationId/modifier',
    loadComponent: () =>
      import('./pages/operation-form/operation-form').then((m) => m.OperationForm),
  },
];
