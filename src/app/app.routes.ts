import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./paginas/resumo').then((m) => m.Resumo), title: 'Sobra' },
  { path: 'cartoes', loadComponent: () => import('./paginas/cartoes').then((m) => m.Cartoes), title: 'Cartões · Sobra' },
  { path: 'contas', loadComponent: () => import('./paginas/contas').then((m) => m.Contas), title: 'Contas · Sobra' },
  { path: 'almoco', loadComponent: () => import('./paginas/almoco').then((m) => m.Almoco), title: 'Almoço · Sobra' },
  { path: 'metas', loadComponent: () => import('./paginas/metas').then((m) => m.Metas), title: 'Mor <3 · Sobra' },
  { path: 'divisao', loadComponent: () => import('./paginas/divisao').then((m) => m.Divisao), title: 'Divisão · Sobra' },
  { path: '**', redirectTo: '' },
];
