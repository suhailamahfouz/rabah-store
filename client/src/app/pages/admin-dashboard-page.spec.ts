import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { throwError } from 'rxjs';
import { AdminService } from '../services/admin.service';
import { AdminDashboardPageComponent } from './admin-dashboard-page';
import { createAdminServiceStub } from './admin-test-helpers';

describe('AdminDashboardPageComponent', () => {
  let api: ReturnType<typeof createAdminServiceStub>;

  beforeEach(() => {
    api = createAdminServiceStub();
    TestBed.configureTestingModule({
      imports: [AdminDashboardPageComponent],
      providers: [provideRouter([]), { provide: AdminService, useValue: api }],
    });
  });

  function createComponent() {
    const fixture = TestBed.createComponent(AdminDashboardPageComponent);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance };
  }

  it('uses only empty API results and does not persist local demo records', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const { component } = createComponent();

    expect(component.products()).toEqual([]);
    expect(component.categories()).toEqual([]);
    expect(component.orders()).toEqual([]);
    expect(component.customers()).toEqual([]);
    expect(setItem).not.toHaveBeenCalledWith('rabah-admin-demo-v1', expect.any(String));
    setItem.mockRestore();
  });

  it('shows loading and empty states based on the actual API result', () => {
    const { fixture, component } = createComponent();
    const page = fixture.nativeElement as HTMLElement;

    expect(component.dashboardState()).toBe('loaded');
    expect(component.ordersState()).toBe('loaded');
    component.selectTab('orders');
    fixture.detectChanges();
    expect(page.textContent).toContain('لسه مفيش أوردرات.');
    expect(page.textContent).not.toContain('RBAH-DEMO');
  });

  it('shows a real API error instead of fake records and retries failed requests', () => {
    api.products = () => throwError(() => new Error('offline'));
    const { fixture, component } = createComponent();
    const page = fixture.nativeElement as HTMLElement;

    expect(component.products()).toEqual([]);
    expect(component.productsState()).toBe('error');
    expect(page.textContent).toContain('إعادة المحاولة');
    expect(page.textContent).not.toContain('BAG-101');

    api.products = createAdminServiceStub().products;
    component.retryData();
    fixture.detectChanges();
    expect(component.productsState()).toBe('loaded');
    expect(component.products()).toEqual([]);
  });

  it('opens the mobile sidebar and closes it after choosing a section', () => {
    const { fixture, component } = createComponent();
    const toggle = fixture.nativeElement.querySelector('.mobile-menu-toggle') as HTMLButtonElement;

    toggle.click();
    fixture.detectChanges();
    expect(component.mobileMenuOpen()).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(fixture.nativeElement.querySelector('.mobile-sidebar-backdrop')).not.toBeNull();

    component.selectTab('orders');
    fixture.detectChanges();
    expect(component.mobileMenuOpen()).toBe(false);
    expect(component.tab()).toBe('orders');
    expect(fixture.nativeElement.querySelector('.mobile-sidebar-backdrop')).toBeNull();
  });

  it('shows a centered in-app confirmation before deleting a product', () => {
    const { fixture, component } = createComponent();
    component.products.set([{
      _id: 'product-1', sku: 'BAG-1', slug: 'bag-one',
      name: { ar: 'حقيبة', en: 'Bag' }, description: { ar: '', en: '' },
      shortDescription: { ar: '', en: '' }, category: 'category-1', price: 100,
      stock: 1, variants: [], images: [], isActive: true, isFeatured: false, isBestSeller: false,
    }]);
    const product = component.products()[0];

    component.deleteProduct(product);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alertdialog"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain(product.name.ar);

    component.cancelDelete();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alertdialog"]')).toBeNull();
    expect(component.products()).toHaveLength(1);
  });

  it('keeps order labels localized', () => {
    const { component } = createComponent();
    expect(component.statusLabel('confirmed')).toBe('اتأكد');
    expect(component.statusLabel('completed')).toBe('اتسلّم');
    expect(component.paymentLabel('awaiting_verification')).toBe('مستني مراجعة التحويل');
  });

  it('shows a WhatsApp confirmation action and builds a complete confirmation message', () => {
    const { fixture, component } = createComponent();
    const order = {
      _id: 'order-1',
      orderNumber: 'RBAH-2026-0001',
      customer: {
        fullName: 'سها محمود',
        phone: '01012345678',
        governorate: 'المنوفية',
        city: 'مدينة السادات',
        address: 'شارع التحرير 12',
        notes: '',
      },
      items: [{
        name: { ar: 'شنطة يد', en: 'Handbag' },
        image: 'https://example.com/handbag.jpg',
        sku: 'BAG-1',
        quantity: 1,
        unitPrice: 500,
      }],
      subtotal: 500,
      shippingFee: 50,
      total: 550,
      currency: 'EGP',
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      orderStatus: 'new',
      createdAt: '2026-01-01T10:00:00.000Z',
    };

    component.orders.set([order]);
    component.selectTab('orders');
    fixture.detectChanges();

    const table = fixture.nativeElement.querySelector('.orders-table') as HTMLElement;
    expect(table.querySelector('thead th')?.textContent).toContain('تأكيد الطلب');
    expect(table.querySelector('tbody td')?.classList).toContain('order-whatsapp-action');
    expect(table.textContent).toContain('تأكيد عبر واتساب');
    expect(table.querySelector('.order-item-image')?.getAttribute('src')).toBe('https://example.com/handbag.jpg');

    const url = component.whatsappConfirmationUrl(order);
    expect(url).toContain('https://wa.me/201012345678?text=');
    const message = decodeURIComponent(url!.split('text=')[1]);
    expect(message).toContain('RBAH-2026-0001');
    expect(message).toContain('المنوفية، مدينة السادات، شارع التحرير 12');
    expect(message).toContain('رقم الموبايل: 01012345678');
  });

  it('rejects cancelled orders and invalid phone numbers before opening WhatsApp', () => {
    const { component } = createComponent();
    const baseOrder = {
      _id: 'order-2',
      orderNumber: 'RBAH-2026-0002',
      customer: { fullName: 'عميل', phone: '123', governorate: '', city: '', address: '', notes: '' },
      items: [],
      subtotal: 100,
      shippingFee: 0,
      total: 100,
      currency: 'EGP',
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      orderStatus: 'cancelled',
      createdAt: '2026-01-01T10:00:00.000Z',
    };

    expect(component.whatsappConfirmationUrl(baseOrder)).toBeNull();
    component.confirmOrderOnWhatsApp(baseOrder);
    expect(component.errorMessage()).toBe('رقم موبايل العميل غير صالح لإرسال رسالة واتساب.');
  });
});
