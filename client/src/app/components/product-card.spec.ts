import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ProductCardComponent } from './product-card';
import { Product } from '../models/store';

const product: Product = {
  id: 'bag-1',
  slug: 'bag-1',
  name: { ar: 'حقيبة', en: 'Bag' },
  description: { ar: '', en: '' },
  shortDescription: { ar: '', en: '' },
  price: 500,
  rating: 0,
  reviewCount: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
  stock: 4,
  category: 'bags',
  colors: ['#111111', '#7B1637'],
  colorOptions: [
    { hex: '#111111', name: { ar: 'أسود', en: 'Black' } },
    { hex: '#7B1637', name: { ar: 'نبيتي', en: 'Burgundy' } },
  ],
  variants: [],
  images: ['https://example.com/black-bag.jpg', 'https://example.com/burgundy-bag.jpg'],
  features: [],
  isBestSeller: false,
};

describe('ProductCardComponent', () => {
  let fixture: ComponentFixture<ProductCardComponent>;

  beforeEach(() => {
    fixture = TestBed.configureTestingModule({
      imports: [ProductCardComponent],
      providers: [provideRouter([])],
    }).createComponent(ProductCardComponent);
    fixture.componentRef.setInput('product', product);
    fixture.componentRef.setInput('lang', 'en');
    fixture.detectChanges();
  });

  afterEach(() => TestBed.resetTestingModule());

  it('shows the matching product image for every colour and labels the selection', () => {
    const root = fixture.nativeElement as HTMLElement;
    const thumbnails = root.querySelectorAll<HTMLImageElement>('.colour-choice img');

    expect(thumbnails).toHaveLength(2);
    expect(thumbnails[0].getAttribute('src')).toBe(product.images[0]);
    expect(thumbnails[1].getAttribute('src')).toBe(product.images[1]);

    root.querySelectorAll<HTMLButtonElement>('.colour-choice')[1].click();
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedColor).toBe('#7B1637');
    expect(root.querySelector('.colour-label')?.textContent).toContain('Burgundy');
    expect(root.querySelector('.image-link img')?.getAttribute('src')).toBe(product.images[1]);
  });
});
