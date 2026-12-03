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
});
