import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminProductPayload, AdminService } from '../services/admin.service';
import { AdminDashboardPageComponent } from './admin-dashboard-page';
import { PRODUCT_COLOR_GROUPS } from '../data/product-colors';
import { createAdminServiceStub } from './admin-test-helpers';
import { of } from 'rxjs';

describe('Admin color palette', () => {
  const product = {
    _id: 'product-1', sku: 'BAG-1', slug: 'bag-one',
    name: { ar: 'حقيبة', en: 'Bag' }, description: { ar: '', en: '' },
    shortDescription: { ar: '', en: '' }, category: 'category-1', price: 100,
    stock: 9, variants: [], images: [], isActive: true, isFeatured: false, isBestSeller: false,
  };
  const adminApi = createAdminServiceStub();

  beforeEach(() => {
    adminApi.saveProduct = (payload, id) => of({ success: true, data: { ...payload, _id: id ?? product._id } });
    TestBed.configureTestingModule({ imports: [AdminDashboardPageComponent], providers: [provideRouter([]), { provide: AdminService, useValue: adminApi }] });
  });

  it('preserves saved selections during editing and changes colors without resetting stock', () => {
    const component = TestBed.createComponent(AdminDashboardPageComponent).componentInstance;
    const [black, white] = PRODUCT_COLOR_GROUPS[0].colors;
    let submitted: AdminProductPayload | undefined;
    const savedProduct = { ...product, colorOptions: [black] };
    component.products.set([savedProduct]);
    component.editProduct(savedProduct);
    expect(component.selectedColorHexes()).toEqual([black.hex]);
    component.toggleProductColor(white);
    component.toggleProductColor(black);
    expect(component.selectedColorHexes()).toEqual([white.hex]);
    adminApi.saveProduct = (payload, id) => {
      submitted = payload;
      return of({ success: true, data: { ...payload, _id: id ?? product._id } });
    };
    component.saveProduct();
    expect(submitted?.stock).toBe(9);
    expect(submitted?.colorOptions).toEqual([white]);
    component.editProduct({ ...savedProduct, colorOptions: [white] });
    expect(component.selectedColorHexes()).toEqual([white.hex]);
  });

  it('saves patterned colors as selectable product color options', () => {
    const component = TestBed.createComponent(AdminDashboardPageComponent).componentInstance;
    const tiger = PRODUCT_COLOR_GROUPS.find(group => group.title === 'نقوش رائجة')!.colors[0];
    component.products.set([product]);
    component.editProduct(product);
    component.toggleProductColor(tiger);
    let submitted: AdminProductPayload | undefined;
    adminApi.saveProduct = (payload, id) => {
      submitted = payload;
      return of({ success: true, data: { ...payload, _id: id ?? product._id } });
    };

    component.saveProduct();

    expect(submitted?.colorOptions).toContainEqual(tiger);
  });
});
