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

  beforeEach(() => {
    mobileMatches = false;
    breakpointListener = undefined;
    vi.stubGlobal('matchMedia', vi.fn(() => ({
      get matches() {
        return mobileMatches;
      },
      addEventListener: (_type: string, listener: () => void) => {
        breakpointListener = listener;
      },
      removeEventListener: vi.fn(),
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
  });

  it('keeps the preview active at every viewport width', () => {
    const fixture = TestBed.createComponent(StackedScrollTestHost);
    fixture.componentInstance.mobileOnly = false;
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('main').classList.contains('scroll-preview')).toBe(true);
  });
});
