import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Category, Lang, Product } from '../models/store';

interface SeoRouteContext {
  language: Lang;
  storeName: string;
  currency: string;
  products: Product[];
  categories: Category[];
}

interface SeoPage {
  title: string;
  description: string;
  canonicalPath: string;
  image?: string;
  imageAlt?: string;
  type?: 'website' | 'product';
  indexable: boolean;
  structuredData?: Record<string, unknown>;
}

const BRAND_NAME = 'RABAH Store';

const POLICY_SEO: Record<string, { ar: { title: string; description: string }; en: { title: string; description: string } }> = {
  privacy: {
    ar: { title: 'سياسة الخصوصية | RABAH Store', description: 'مسودة سياسة الخصوصية لمتجر RABAH، قيد اعتماد مالك المتجر والمراجعة القانونية.' },
    en: { title: 'Privacy Policy | RABAH Store', description: 'Draft RABAH Store privacy policy, pending store-owner approval and legal review.' },
  },
  terms: {
    ar: { title: 'الشروط والأحكام | RABAH Store', description: 'مسودة شروط وأحكام متجر RABAH، قيد اعتماد مالك المتجر والمراجعة القانونية.' },
    en: { title: 'Terms and Conditions | RABAH Store', description: 'Draft RABAH Store terms and conditions, pending store-owner approval and legal review.' },
  },
  returns: {
    ar: { title: 'الاستبدال والاسترجاع | RABAH Store', description: 'مسودة سياسة الاستبدال والاسترجاع لمتجر RABAH، قيد اعتماد مالك المتجر.' },
    en: { title: 'Returns and Exchanges | RABAH Store', description: 'Draft RABAH Store returns and exchanges policy, pending store-owner approval.' },
  },
  shipping: {
    ar: { title: 'الشحن والتوصيل | RABAH Store', description: 'مسودة سياسة الشحن والتوصيل لمتجر RABAH، قيد اعتماد مالك المتجر.' },
    en: { title: 'Shipping and Delivery | RABAH Store', description: 'Draft RABAH Store shipping and delivery policy, pending store-owner approval.' },
  },
  contact: {
    ar: { title: 'التواصل ودعم العملاء | RABAH Store', description: 'معلومات التواصل ودعم العملاء لمتجر RABAH، بانتظار اعتماد بيانات المتجر.' },
    en: { title: 'Contact and Customer Support | RABAH', description: 'RABAH Store contact and customer-support details, pending approved store information.' },
  },
};

/**
 * Owns the document-level SEO tags for this client-rendered storefront.
 * Language is deliberately part of the canonical URL so the Arabic and English
 * versions are independently discoverable (`?lang=ar` and `?lang=en`).
 */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly document = inject(DOCUMENT);
  private readonly title = inject(Title);

  updateForRoute(currentUrl: string, context: SeoRouteContext): void {
    const parsedUrl = new URL(currentUrl, 'https://rabah.local');
    const path = parsedUrl.pathname.replace(/\/+$/, '') || '/';
    const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
    const productSlug = parts[0] === 'product' ? parts[1] : undefined;
    const categorySlug = parts[0] === 'catalog'
      ? (parts[1] || parsedUrl.searchParams.get('category') || undefined)
      : undefined;
    const category = categorySlug
      ? context.categories.find((item) => item.slug === categorySlug)
      : undefined;
    const product = productSlug
      ? context.products.find((item) => item.slug === productSlug)
      : undefined;

    let page: SeoPage;
    if (productSlug) {
      page = product
        ? this.productPage(product, context)
        : this.notFoundPage(`/product/${encodeURIComponent(productSlug)}`, context);
    } else if (parts[0] === 'catalog' && categorySlug) {
      page = category
        ? this.categoryPage(category, context)
        : this.notFoundPage(`/catalog/${encodeURIComponent(categorySlug)}`, context);
    } else if (parts[0] === 'catalog') {
      page = this.catalogPage(context);
    } else if (path === '/') {
      page = this.homePage(context);
    } else if (parts[0] === 'policies' && parts.length === 2 && POLICY_SEO[parts[1]]) {
      page = this.policyPage(parts[1], context);
    } else {
      page = this.privateOrUtilityPage(path, context);
    }

    // Search, sort, price, and colour views are useful for shoppers but should
    // not create duplicate indexed catalog pages. Category landing pages have
    // their own clean, indexable canonical URLs above.
    const hasCatalogFilters = parts[0] === 'catalog' && [...parsedUrl.searchParams.keys()]
      .some((key) => key !== 'lang');
    if (hasCatalogFilters) {
      page = { ...page, indexable: false };
    }

    this.apply(page, context);
  }

  private homePage(context: SeoRouteContext): SeoPage {
    const isArabic = context.language === 'ar';
    const storeName = this.storeName(context.storeName);
    return {
      title: isArabic
        ? `${storeName} مصر | شنط وإكسسوارات وهدايا أنيقة`
        : `${storeName} Egypt | Bags, Accessories & Gifts`,
      description: isArabic
        ? `تسوّقي شنط وإكسسوارات وهدايا مختارة من ${storeName} في مصر. اكتشفي قطعًا أنيقة تضيف لمسة مميزة لكل يوم.`
        : `Shop thoughtfully selected bags, accessories, and gifts at ${storeName} Egypt. Discover elegant pieces for every day.`,
      canonicalPath: '/',
      image: '/logo-gold.png',
      imageAlt: BRAND_NAME,
      type: 'website',
      indexable: true,
      structuredData: this.homeStructuredData(),
    };
  }

  private catalogPage(context: SeoRouteContext): SeoPage {
    const isArabic = context.language === 'ar';
    const storeName = this.storeName(context.storeName);
    return {
      title: isArabic ? `تسوق المجموعة | ${storeName}` : `Shop the collection | ${storeName}`,
      description: isArabic
        ? `تصفح أحدث منتجات ${storeName} المختارة بعناية.`
        : `Browse the latest thoughtfully selected products from ${storeName}.`,
      canonicalPath: '/catalog',
      image: '/logo-gold.png',
      imageAlt: storeName,
      type: 'website',
      indexable: true,
    };
  }

  private categoryPage(category: Category, context: SeoRouteContext): SeoPage {
    const language = context.language;
    const storeName = this.storeName(context.storeName);
    const name = this.localized(category.label, language);
    const isArabicBags = category.slug === 'bags' && language === 'ar';
    const categoryDescription = this.localized(category.description, language);
    const description = isArabicBags
      ? `تسوّقي شنط حريمي أنيقة من ${storeName}، واكتشفي حقائب تضيف لمسة مميزة لإطلالتك.`
      : categoryDescription
        || (language === 'ar'
        ? `تسوّقي ${name} من ${storeName}، واكتشفي اختيارات أنيقة تناسب استخدامك اليومي.`
        : `Shop the curated ${name} collection from ${storeName}.`);
    const canonicalPath = `/catalog/${encodeURIComponent(category.slug)}`;
    const canonicalUrl = this.absoluteUrl(this.localizedPath(canonicalPath, language));
    return {
      title: isArabicBags
        ? `شنط حريمي | ${storeName} مصر`
        : language === 'ar' ? `${name} من ${storeName} | تسوّقي الآن` : `${name} | ${storeName} Egypt`,
      description,
      canonicalPath,
      image: category.image || '/logo-gold.png',
      imageAlt: name,
      type: 'website',
      indexable: true,
      structuredData: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': `${canonicalUrl}#webpage`,
        url: canonicalUrl,
        name: `${name} | ${storeName}`,
        description: this.cleanText(description, 5000),
        breadcrumb: this.breadcrumbSchema([
          { name: language === 'ar' ? 'الرئيسية' : 'Home', url: this.absoluteUrl(this.localizedPath('/', language)) },
          { name: language === 'ar' ? 'المتجر' : 'Shop', url: this.absoluteUrl(this.localizedPath('/catalog', language)) },
          { name, url: canonicalUrl },
        ]),
      },
    };
  }

  private productPage(product: Product, context: SeoRouteContext): SeoPage {
    const language = context.language;
    const storeName = this.storeName(context.storeName);
    const name = this.localized(product.name, language);
    const description = this.localized(product.shortDescription, language)
      || this.localized(product.description, language)
      || (language === 'ar' ? `تسوق ${name} من ${storeName}.` : `Shop ${name} from ${storeName}.`);
    const canonicalPath = `/product/${encodeURIComponent(product.slug)}`;
    const canonicalUrl = this.absoluteUrl(this.localizedPath(canonicalPath, language));
    const image = product.images.find(Boolean) || '/logo-gold.png';
    const category = context.categories.find((item) => item.id === product.category || item.slug === product.category);
    const breadcrumbItems = [
      { name: language === 'ar' ? 'الرئيسية' : 'Home', url: this.absoluteUrl(this.localizedPath('/', language)) },
      { name: language === 'ar' ? 'المتجر' : 'Shop', url: this.absoluteUrl(this.localizedPath('/catalog', language)) },
      ...(category ? [{
        name: this.localized(category.label, language),
        url: this.absoluteUrl(this.localizedPath(`/catalog/${encodeURIComponent(category.slug)}`, language)),
      }] : []),
      { name, url: canonicalUrl },
    ];
    const schema: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Product',
          '@id': `${canonicalUrl}#product`,
          name,
          description: this.cleanText(description, 5000),
          sku: product.sku || product.slug,
          image: product.images.filter(Boolean).map((item) => this.absoluteUrl(item)),
          url: canonicalUrl,
          brand: { '@type': 'Brand', name: storeName },
          offers: {
            '@type': 'Offer',
            url: canonicalUrl,
            priceCurrency: context.currency || 'EGP',
            price: product.price,
            availability: product.stock > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
            itemCondition: 'https://schema.org/NewCondition',
          },
        },
        {
          '@type': 'WebPage',
          '@id': `${canonicalUrl}#webpage`,
          url: canonicalUrl,
          name: `${name} | ${storeName}`,
          mainEntity: { '@id': `${canonicalUrl}#product` },
          breadcrumb: this.breadcrumbSchema(breadcrumbItems),
        },
      ],
    };

    return {
      title: language === 'ar' ? `${name} | ${storeName} مصر` : `${name} | ${storeName} Egypt`,
      description,
      canonicalPath,
      image,
      imageAlt: name,
      type: 'product',
      indexable: true,
      structuredData: schema,
    };
  }

  private privateOrUtilityPage(path: string, context: SeoRouteContext): SeoPage {
    const storeName = this.storeName(context.storeName);
    const isArabic = context.language === 'ar';
    return {
      title: isArabic ? `${storeName} | المتجر` : `${storeName} | Store`,
      description: isArabic ? `تسوق أحدث اختيارات ${storeName}.` : `Shop the latest selections from ${storeName}.`,
      canonicalPath: path,
      image: '/logo-gold.png',
      imageAlt: storeName,
      type: 'website',
      // Checkout, accounts, admin, and any unmatched utility route must not
      // compete with the public catalog in search results.
      indexable: false,
    };
  }

  private policyPage(slug: string, context: SeoRouteContext): SeoPage {
    const copy = POLICY_SEO[slug][context.language];
    return {
      title: copy.title,
      description: copy.description,
      canonicalPath: `/policies/${slug}`,
      image: '/logo-gold.png',
      imageAlt: this.storeName(context.storeName),
      type: 'website',
      indexable: true,
    };
  }

  private notFoundPage(path: string, context: SeoRouteContext): SeoPage {
    const storeName = this.storeName(context.storeName);
    return {
      title: `${storeName} | Store`,
      description: context.language === 'ar' ? `اكتشف منتجات ${storeName}.` : `Discover products from ${storeName}.`,
      canonicalPath: path,
      image: '/logo-gold.png',
      imageAlt: storeName,
      type: 'website',
      indexable: false,
    };
  }

  private apply(page: SeoPage, context: SeoRouteContext): void {
    const language = context.language;
    const description = this.cleanText(page.description, 160);
    const canonical = this.absoluteUrl(this.localizedPath(page.canonicalPath, language));
    const image = this.absoluteUrl(page.image || '/logo-gold.png');
    const locale = language === 'ar' ? 'ar_EG' : 'en_US';
    const alternateLocale = language === 'ar' ? 'en_US' : 'ar_EG';

    this.document.documentElement.lang = language;
    this.document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    this.title.setTitle(this.cleanText(page.title, 120));
    this.setMeta('name', 'description', description);
    this.setMeta('name', 'robots', page.indexable ? 'index, follow, max-image-preview:large' : 'noindex, nofollow');
    this.setMeta('property', 'og:title', this.cleanText(page.title, 120));
    this.setMeta('property', 'og:description', description);
    this.setMeta('property', 'og:type', page.type || 'website');
    this.setMeta('property', 'og:url', canonical);
    this.setMeta('property', 'og:image', image);
    this.setMeta('property', 'og:image:alt', page.imageAlt || this.storeName(context.storeName));
    this.setMeta('property', 'og:site_name', BRAND_NAME);
    this.setMeta('property', 'og:locale', locale);
    this.setMeta('property', 'og:locale:alternate', alternateLocale);
    this.setMeta('name', 'twitter:card', 'summary_large_image');
    this.setMeta('name', 'twitter:title', this.cleanText(page.title, 120));
    this.setMeta('name', 'twitter:description', description);
    this.setMeta('name', 'twitter:image', image);
    this.setLink('canonical', { rel: 'canonical', href: canonical });
    this.setLink('alternate-ar', {
      rel: 'alternate', hreflang: 'ar', href: this.absoluteUrl(this.localizedPath(page.canonicalPath, 'ar')),
    });
    this.setLink('alternate-en', {
      rel: 'alternate', hreflang: 'en', href: this.absoluteUrl(this.localizedPath(page.canonicalPath, 'en')),
    });
    this.setLink('alternate-default', {
      rel: 'alternate', hreflang: 'x-default', href: this.absoluteUrl(this.localizedPath(page.canonicalPath, 'ar')),
    });
    this.setStructuredData(page.structuredData);
  }

  private setMeta(attribute: 'name' | 'property', key: string, content: string): void {
    let element = this.document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
    if (!element) {
      element = this.document.createElement('meta');
      element.setAttribute(attribute, key);
      this.document.head.appendChild(element);
    }
    element.content = content;
  }

  private setLink(key: string, attributes: Record<string, string>): void {
    let element = this.document.head.querySelector<HTMLLinkElement>(`link[data-rabah-seo="${key}"]`);
    if (!element && key === 'canonical') {
      element = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    }
    if (!element && attributes['rel'] === 'alternate' && attributes['hreflang']) {
      element = this.document.head.querySelector<HTMLLinkElement>(
        `link[rel="alternate"][hreflang="${attributes['hreflang']}"]`,
      );
    }
    if (!element) {
      element = this.document.createElement('link');
      this.document.head.appendChild(element);
    }
    element.dataset['rabahSeo'] = key;
    Object.entries(attributes).forEach(([name, value]) => element!.setAttribute(name, value));
  }

  private setStructuredData(data: Record<string, unknown> | undefined): void {
    const id = 'rabah-structured-data';
    const existing = this.document.getElementById(id);
    if (!data) {
      existing?.remove();
      return;
    }
    const script = existing ?? this.document.createElement('script');
    script.id = id;
    script.setAttribute('type', 'application/ld+json');
    script.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
    if (!existing) this.document.head.appendChild(script);
  }

  private localized(value: { ar: string; en: string }, language: Lang): string {
    return value[language] || value.ar || value.en || '';
  }

  private localizedPath(path: string, language: Lang): string {
    const url = new URL(path, 'https://rabah.local');
    url.searchParams.set('lang', language);
    return `${url.pathname}${url.search}`;
  }

  private absoluteUrl(path: string): string {
    try {
      return new URL(path, this.document.location?.origin || 'http://localhost').toString();
    } catch {
      return path;
    }
  }

  private cleanText(value: string, maxLength: number): string {
    const text = value.replace(/\s+/g, ' ').trim();
    return text.length <= maxLength ? text : `${text.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
  }

  private storeName(value: string): string {
    const name = this.cleanText(value || 'RABAH', 80);
    return name.toLocaleLowerCase() === 'rabah' ? BRAND_NAME : name;
  }

  private homeStructuredData(): Record<string, unknown> {
    const siteUrl = this.absoluteUrl('/');
    const logoUrl = this.absoluteUrl('/logo-gold.png');
    const organizationId = `${siteUrl}#organization`;
    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          '@id': `${siteUrl}#website`,
          url: siteUrl,
          name: BRAND_NAME,
          alternateName: ['RABAH', 'رباح', 'رباح ستور'],
          publisher: { '@id': organizationId },
        },
        {
          '@type': 'Organization',
          '@id': organizationId,
          name: BRAND_NAME,
          url: siteUrl,
          logo: { '@type': 'ImageObject', url: logoUrl },
        },
        {
          '@type': 'OnlineStore',
          '@id': `${siteUrl}#online-store`,
          name: BRAND_NAME,
          url: siteUrl,
          logo: logoUrl,
          parentOrganization: { '@id': organizationId },
        },
      ],
    };
  }

  private breadcrumbSchema(items: Array<{ name: string; url: string }>): Record<string, unknown> {
    return {
      '@type': 'BreadcrumbList',
      itemListElement: items.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.name,
        item: item.url,
      })),
    };
  }
}
