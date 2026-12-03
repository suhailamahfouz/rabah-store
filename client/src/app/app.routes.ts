import { Routes } from '@angular/router';
import { adminGuard } from './guards/admin.guard';
import { HomePageComponent } from './pages/home-page';
import { customerGuard } from './guards/customer.guard';

export const routes: Routes = [
  { path: '', component: HomePageComponent },
  { path: 'scroll-preview', loadComponent: () => import('./pages/scroll-preview-page').then((module) => module.ScrollPreviewPageComponent) },
  { path: 'catalog', loadComponent: () => import('./pages/catalog-page').then((module) => module.CatalogPageComponent) },
  { path: 'catalog/:categoryId', loadComponent: () => import('./pages/catalog-page').then((module) => module.CatalogPageComponent) },
  { path: 'product/:slug', loadComponent: () => import('./pages/product-detail-page').then((module) => module.ProductDetailPageComponent) },
  { path: 'cart', loadComponent: () => import('./pages/cart-page').then((module) => module.CartPageComponent) },
  { path: 'checkout', loadComponent: () => import('./pages/checkout-page').then((module) => module.CheckoutPageComponent) },
  { path: 'account/orders', loadComponent: () => import('./pages/my-orders-page').then((module) => module.MyOrdersPageComponent), canActivate: [customerGuard] },
  { path: 'orders', redirectTo: 'account/orders', pathMatch: 'full' },
  { path: 'track-order', loadComponent: () => import('./pages/track-order-page').then((module) => module.TrackOrderPageComponent) },
  { path: 'policies/:slug', loadComponent: () => import('./pages/store-policy-page').then((module) => module.StorePolicyPageComponent) },
  { path: 'login', loadComponent: () => import('./pages/auth-page').then((module) => module.AuthPageComponent) },
  { path: 'auth', redirectTo: 'login', pathMatch: 'full' },
  { path: 'admin/login', redirectTo: 'login', pathMatch: 'full' },
  { path: 'admin', loadComponent: () => import('./pages/admin-dashboard-page').then((module) => module.AdminDashboardPageComponent), canActivate: [adminGuard] },
  { path: '**', redirectTo: '' },
];
