import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./features/chat/pages/chat.page').then((m) => m.ChatPage) },
  {
    path: 'panel', data: { kind: 'dashboard', title: 'Panel de control', subtitle: 'Visión general del inventario' },
    loadComponent: () => import('./features/insights/pages/insights.page').then((m) => m.InsightsPage),
  },
  {
    path: 'analisis', data: { kind: 'analytics', title: 'Análisis y estadísticas', subtitle: 'Ventas, evolución y riesgos' },
    loadComponent: () => import('./features/insights/pages/insights.page').then((m) => m.InsightsPage),
  },
  {
    path: 'inventario', data: { kind: 'inventory', title: 'Inventario', subtitle: 'Stock actual por producto', filterKey: 'status', filterLabel: 'Estado' },
    loadComponent: () => import('./features/inventory/pages/table.page').then((m) => m.TablePage),
  },
  {
    path: 'productos', data: { kind: 'products', title: 'Productos', subtitle: 'Catálogo, precios y proveedores', filterKey: 'category', filterLabel: 'Categoría' },
    loadComponent: () => import('./features/inventory/pages/table.page').then((m) => m.TablePage),
  },
  {
    path: 'movimientos', data: { kind: 'movements', title: 'Movimientos de stock', subtitle: 'Últimas 1.000 entradas, salidas y ajustes', filterKey: 'mov_type', filterLabel: 'Tipo' },
    loadComponent: () => import('./features/inventory/pages/table.page').then((m) => m.TablePage),
  },
  { path: 'historial', loadComponent: () => import('./features/history/pages/history.page').then((m) => m.HistoryPage) },
  { path: 'configuracion', loadComponent: () => import('./features/settings/pages/settings.page').then((m) => m.SettingsPage) },
  { path: '**', redirectTo: '' },
];
