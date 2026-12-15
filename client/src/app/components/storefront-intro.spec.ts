import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { StorefrontIntroComponent } from './storefront-intro';

describe('StorefrontIntroComponent', () => {
  let fixture: ComponentFixture<StorefrontIntroComponent>;

  beforeEach(() => {
    vi.useFakeTimers();
    document.documentElement.dataset['storefrontIntroStartedAt'] = String(performance.now());
    fixture = TestBed.configureTestingModule({ imports: [StorefrontIntroComponent] })
      .createComponent(StorefrontIntroComponent);
  });

  afterEach(() => {
    fixture.destroy();
    delete document.documentElement.dataset['storefrontIntroStartedAt'];
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });

  it('removes the startup animation after at most 1.5 seconds', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.backend-splash')).not.toBeNull();

    vi.advanceTimersByTime(1_500);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.backend-splash')).toBeNull();
  });
});
