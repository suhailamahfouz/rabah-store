import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { StoreService } from '../services/store.service';
import { StorePolicyPageComponent } from './store-policy-page';

describe('StorePolicyPageComponent', () => {
  const language = signal<'ar' | 'en'>('ar');

  beforeEach(() => language.set('ar'));

  function createPage(slug: string) {
    TestBed.configureTestingModule({
      imports: [StorePolicyPageComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ slug })) } },
        { provide: StoreService, useValue: { lang: language } },
      ],
    });
    const fixture = TestBed.createComponent(StorePolicyPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('renders bilingual policy content with owner-approval placeholders', () => {
    const fixture = createPage('returns');
    const page = fixture.nativeElement.querySelector('main') as HTMLElement;

    expect(page.getAttribute('dir')).toBe('rtl');
    expect(page.textContent).toContain('سياسة الاستبدال والاسترجاع');
    expect(page.textContent).toContain('يلزم اعتماد كل البنود');

    language.set('en');
    fixture.detectChanges();
    expect(page.getAttribute('dir')).toBe('ltr');
    expect(page.textContent).toContain('Returns and Exchanges Policy');
    expect(page.textContent).toContain('no return window or refund entitlement is assumed');
  });

  it('does not present an unknown policy slug as a real page', () => {
    const fixture = createPage('unknown');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('الصفحة غير متاحة');
  });
});
