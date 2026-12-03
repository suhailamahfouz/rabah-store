import { of } from 'rxjs';
import { AdminDashboardData, AdminSettings, AdminService } from '../services/admin.service';

export function createAdminServiceStub() {
  const settings: AdminSettings = {
    storeName: 'RABAH',
    logoUrl: '',
    hero: { posterUrl: '' },
    promoBanner: { image: '', isActive: false },
    featuredCollection: { image: '' },
    currency: 'EGP',
    deliveryFee: 0,
    freeShippingThreshold: null,
    announcement: { ar: '', en: '', isActive: false },
    contact: { phone: '', whatsapp: '', email: '' },
    social: { instagram: '', facebook: '', tiktok: '' },
    instapay: { enabled: false, identifier: '', accountName: '', instructions: { ar: '', en: '' } },
    shipping: { enabled: true, freeShipping: { enabled: false, threshold: 0 }, zones: [] },
  };
  const dashboard: AdminDashboardData = {
    summary: {
      sales: 0, orders: 0, newOrders: 0, pendingOrders: 0, completedOrders: 0,
      cancelledOrders: 0, products: 0, categories: 0, customers: 0,
    },
    dailySales: { current: 0, previous: 0, changePercent: null },
    monthlySales: { current: 0, previous: 0, changePercent: null },
    latestOrders: [],
  };

  return {
    session: () => of({ success: true as const, admin: { id: 'admin-1', name: 'Admin', email: 'admin@example.test' } }),
    dashboard: () => of({ success: true as const, data: dashboard }),
    products: () => of({ success: true as const, data: [], pagination: { page: 1, limit: 20, total: 0, pages: 0 } }),
    saveProduct: (payload: Parameters<AdminService['saveProduct']>[0], id?: string) => of({
      success: true as const,
      data: { ...payload, _id: id ?? 'saved-product' },
    }),
    uploadProductImages: () => of({ success: true as const, data: [] }),
    uploadImage: () => of({ success: true as const, data: [] }),
    deactivateProduct: () => of({ success: true as const }),
    setProductActive: () => of({ success: true as const, data: {} }),
    categories: () => of({ success: true as const, data: [] }),
    saveCategory: () => of({ success: true as const, data: {} }),
    deleteCategory: () => of({ success: true as const, data: { id: '' } }),
    setCategoryActive: () => of({ success: true as const, data: {} }),
    orders: () => of({ success: true as const, data: [] }),
    paymentProofUrl: (id: string) => `/api/admin/orders/${id}/proof`,
    updateOrder: () => of({ success: true as const, data: {} }),
    customers: () => of({ success: true as const, data: [], pagination: { page: 1, limit: 25, total: 0, pages: 0 } }),
    customer: () => of({ success: true as const, data: { customer: { _id: '', name: '', createdAt: '' }, summary: { orderCount: 0, totalSpent: 0 }, orders: [] } }),
    settings: () => of({ success: true as const, data: settings }),
    saveSettings: (value: AdminSettings) => of({ success: true as const, data: value }),
    shippingSettings: () => of({ success: true as const, data: settings }),
    logout: () => of({ success: true as const }),
  };
}
