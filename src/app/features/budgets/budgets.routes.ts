import { Routes } from '@angular/router';

export const BUDGETS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/budget-list/budget-list').then((m) => m.BudgetList),
  },
  {
    path: 'nouveau',
    loadComponent: () => import('./pages/budget-form/budget-form').then((m) => m.BudgetForm),
  },
  {
    path: ':id',
    loadComponent: () => import('./pages/budget-detail/budget-detail').then((m) => m.BudgetDetail),
  },
];
