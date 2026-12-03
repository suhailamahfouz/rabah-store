import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CartNotificationComponent } from './cart-notification';
import { type CartNotification, StoreService } from '../services/store.service';

describe('CartNotificationComponent mini cart drawer', () => {
  const notification = signal<CartNotification | null>({
    id: 1,
    productId: 'product-1',
    productName: 'Velvet bag',
    color: '#641B2E',
    quantity: 2,
  });
  const product = {
    id: 'product-1',
    name: { ar: 'حقيبة مخملية', en: 'Velvet bag' },
    price: 349,
    images: ['/velvet-bag.jpg'],
  };

  beforeEach(() => {
    notification.set({
      id: 1,
      productId: 'product-1',
      productName: 'Velvet bag',
      color: '#641B2E',
      quantity: 2,
    });
    TestBed.configureTestingModule({
      imports: [CartNotificationComponent],
      providers: [
        provideRouter([]),
        {
          provide: StoreService,
          useValue: {
            cartNotification: notification,
            lang: signal<'en' | 'ar'>('en'),
            currency: signal('EGP'),
            subtotal: 698,
            getProductById: () => product,
            colorName: () => 'Burgundy',
            dismissCartNotification: () => notification.set(null),
          },
        },
      ],
    });
  });

  it('shows the added product image, colour, price, and checkout action without navigating automatically', () => {
    const fixture = TestBed.createComponent(CartNotificationComponent);
    fixture.detectChanges();
    const drawer = fixture.nativeElement.querySelector('.mini-cart-drawer') as HTMLElement;

    expect(drawer).not.toBeNull();
    expect(drawer.querySelector('img')?.getAttribute('src')).toBe('/velvet-bag.jpg');
    expect(drawer.textContent).toContain('Burgundy');
    expect(drawer.textContent).toContain('349 EGP');
    expect(drawer.querySelector('.mini-cart-checkout')?.textContent).toContain('Proceed to checkout');
    expect(notification()).not.toBeNull();
  });

  it('closes from the continue-shopping action', () => {
    const fixture = TestBed.createComponent(CartNotificationComponent);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.mini-cart-continue') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(notification()).toBeNull();
    expect(fixture.nativeElement.querySelector('.mini-cart-drawer')).toBeNull();
  });
});
