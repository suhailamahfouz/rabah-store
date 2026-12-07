import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { StackedScrollDirective } from './stacked-scroll.directive';

@Component({
  standalone: true,
  imports: [StackedScrollDirective],
  template: '<main [appStackedScroll]="true" [appStackedScrollMobileOnly]="mobileOnly"></main>',
})
class StackedScrollTestHost {
  mobileOnly = true;
}

describe('stacked scroll breakpoint', () => {
  let mobileMatches: boolean;
  let breakpointListener: (() => void) | undefined;
  let addModernListener: ReturnType<typeof vi.fn>;
  let removeModernListener: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mobileMatches = false;
    breakpointListener = undefined;
    addModernListener = vi.fn((_type: string, listener: () => void) => {
      breakpointListener = listener;
    });
    removeModernListener = vi.fn();
    vi.stubGlobal('matchMedia', vi.fn(() => ({
      get matches() {
        return mobileMatches;
      },
      addEventListener: addModernListener,
      removeEventListener: removeModernListener,
    })));
    TestBed.configureTestingModule({ imports: [StackedScrollTestHost] });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });

  it('activates only below the mobile breakpoint and updates when the viewport crosses it', () => {
    const fixture = TestBed.createComponent(StackedScrollTestHost);
    fixture.detectChanges();
    const panel = fixture.nativeElement.querySelector('main') as HTMLElement;

    expect(panel.classList.contains('scroll-preview')).toBe(false);
    expect(matchMedia).toHaveBeenCalledWith('(max-width: 767px)');

    mobileMatches = true;
    breakpointListener?.();
    expect(panel.classList.contains('scroll-preview')).toBe(true);

    mobileMatches = false;
    breakpointListener?.();
    expect(panel.classList.contains('scroll-preview')).toBe(false);

    fixture.destroy();
    expect(removeModernListener).toHaveBeenCalledWith('change', breakpointListener);
  });

  it('keeps the preview active at every viewport width', () => {
    const fixture = TestBed.createComponent(StackedScrollTestHost);
    fixture.componentInstance.mobileOnly = false;
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('main').classList.contains('scroll-preview')).toBe(true);
  });

  it('supports legacy MediaQueryList listeners and removes them on destroy', () => {
    let legacyListener: (() => void) | undefined;
    const addLegacyListener = vi.fn((listener: () => void) => { legacyListener = listener; });
    const removeLegacyListener = vi.fn();
    vi.stubGlobal('matchMedia', () => ({
      get matches() {
        return mobileMatches;
      },
      addListener: addLegacyListener,
      removeListener: removeLegacyListener,
    }));

    const fixture = TestBed.createComponent(StackedScrollTestHost);
    fixture.detectChanges();
    mobileMatches = true;
    legacyListener?.();
    expect(fixture.nativeElement.querySelector('main').classList.contains('scroll-preview')).toBe(true);

    fixture.destroy();
    expect(addLegacyListener).toHaveBeenCalledWith(legacyListener);
    expect(removeLegacyListener).toHaveBeenCalledWith(legacyListener);
  });

  it('does not throw when MediaQueryList has no change-listener methods', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));

    const fixture = TestBed.createComponent(StackedScrollTestHost);
    expect(() => fixture.detectChanges()).not.toThrow();
    expect(fixture.nativeElement.querySelector('main').classList.contains('scroll-preview')).toBe(true);
    fixture.destroy();
  });
});
