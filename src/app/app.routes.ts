import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: 'dashboard',
    loadComponent: () => import('./components/dashboard/dashboard').then(m => m.DashboardComponent)
  },
  {
    path: 'flights',
    loadComponent: () => import('./components/flight-list/flight-list').then(m => m.FlightListComponent)
  },
  {
    path: '**',
    redirectTo: 'dashboard'
  }
];
