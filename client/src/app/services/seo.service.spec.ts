import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Category, Product } from '../models/store';
import { SeoService } from './seo.service';

const category: Category = {
  id: 'bags',
  slug: 'bags',
  label: { ar: 'شنط', en: 'Bags' },
  icon: 'bag',
  description: { ar: 'شنط أنيقة للاستخدام اليومي.', en: 'Elegant bags for everyday use.' },
};

const product: Product = {
  id: 'bag-1',
  sku: 'BAG-1',
  slug: 'everyday-bag',
  name: { ar: 'شنطة يومية', en: 'Everyday Bag' },
  description: { ar: 'شنطة أنيقة للاستخدام اليومي.', en: 'An elegant bag for everyday use.' },
  shortDescription: { ar: 'شنطة عملية وأنيقة.', en: 'A practical, elegant bag.' },
  price: 500,
  rating: 0,
  reviewCount: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
  stock: 2,
  category: 'bags',
  colors: [],
  variants: [],
  images: ['/bag.jpg'],
  features: [],
  isBestSeller: false,
};

describe('SeoService', () => {
  let seo: SeoService;
  let document: Document;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [SeoService] });
    seo = TestBed.inject(SeoService);
    document = TestBed.inject(DOCUMENT);
  });

  afterEach(() => TestBed.resetTestingModule());

  it('sets bilingual homepage metadata and the canonical language alternates', () => {
    seo.updateForRoute('/?lang=ar', {
      language: 'ar', storeName: 'RABAH', currency: 'EGP', products: [], categories: [],
    });

    expect(document.title).toContain('RABAH Store');
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toContain('شنط');
    expect(document.querySelector('meta[property="og:site_name"]')?.getAttribute('content')).toBe('RABAH Store');
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${document.location.origin}/?lang=ar`);
    expect(document.querySelector('link[hreflang="en"]')?.getAttribute('href')).toBe(`${document.location.origin}/?lang=en`);
    expect(document.head.querySelectorAll('link[rel="alternate"][hreflang="ar"]')).toHaveLength(1);
    expect(document.head.querySelectorAll('link[rel="alternate"][hreflang="en"]')).toHaveLength(1);
    expect(document.head.querySelectorAll('link[rel="alternate"][hreflang="x-default"]')).toHaveLength(1);

    seo.updateForRoute('/?lang=en', {
      language: 'en', storeName: 'RABAH', currency: 'EGP', products: [], categories: [],
    });

    expect(document.title).toContain('Egypt');
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toContain('bags');
  });

  it('emits the RABAH WebSite and verified organization/store identity on the homepage', () => {
    seo.updateForRoute('/', {
      language: 'ar', storeName: 'RABAH', currency: 'EGP', products: [], categories: [],
    });

    const schema = JSON.parse(document.getElementById('rabah-structured-data')!.textContent!) as {
      '@graph': Array<{ '@type': string; name: string; alternateName?: string[] }>;
    };
    const website = schema['@graph'].find((item) => item['@type'] === 'WebSite');

    expect(website?.name).toBe('RABAH Store');
    expect(website?.alternateName).toEqual(expect.arrayContaining(['RABAH', 'رباح']));
    expect(schema['@graph'].map((item) => item['@type'])).toEqual(expect.arrayContaining(['Organization', 'OnlineStore']));
  });

  it('adds collection breadcrumbs and product data with a category breadcrumb', () => {
    const context = {
      language: 'ar' as const, storeName: 'RABAH', currency: 'EGP', products: [product], categories: [category],
    };
    seo.updateForRoute('/catalog/bags?lang=ar', context);

    const collectionSchema = JSON.parse(document.getElementById('rabah-structured-data')!.textContent!) as {
      '@type': string;
      breadcrumb: { itemListElement: Array<{ name: string }> };
    };
    expect(collectionSchema['@type']).toBe('CollectionPage');
    expect(collectionSchema.breadcrumb.itemListElement.map((item) => item.name)).toEqual(['الرئيسية', 'المتجر', 'شنط']);
    expect(document.title).toContain('شنط حريمي');
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toContain('شنط حريمي');

    seo.updateForRoute('/product/everyday-bag?lang=ar', context);
    const productSchema = JSON.parse(document.getElementById('rabah-structured-data')!.textContent!) as {
      '@graph': Array<{ '@type': string; breadcrumb?: { itemListElement: Array<{ name: string }> } }>;
    };
    const productPage = productSchema['@graph'].find((item) => item['@type'] === 'WebPage');
    expect(productPage?.breadcrumb?.itemListElement.map((item) => item.name))
      .toEqual(['الرئيسية', 'المتجر', 'شنط', 'شنطة يومية']);
    expect(document.querySelector('meta[property="og:type"]')?.getAttribute('content')).toBe('product');
  });
});
