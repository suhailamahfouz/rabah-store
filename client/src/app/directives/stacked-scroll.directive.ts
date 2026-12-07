import { AfterViewInit, Directive, ElementRef, Input, OnDestroy } from '@angular/core';

@Directive({
  selector: '[appStackedScroll]',
  standalone: true,
})
export class StackedScrollDirective implements AfterViewInit, OnDestroy {
  private enabled = false;
  private mobileOnly = false;
  private active = false;
  private viewInitialized = false;
  private header?: HTMLElement;
  private resizeObserver?: ResizeObserver;
  private listeningForResize = false;
  private mobileQuery?: MediaQueryList;
  private listeningForMobileChange = false;
  private usingLegacyMobileListener = false;
  private readonly updateHeaderHeight = (): void => {
    if (!this.header) return;
    this.element.nativeElement.style.setProperty(
      '--stack-header-height',
      `${this.header.getBoundingClientRect().height}px`,
    );
  };
  private readonly updateForMobileBreakpoint = (): void => this.updateState();

  constructor(private readonly element: ElementRef<HTMLElement>) {}

  @Input()
  set appStackedScroll(enabled: boolean) {
    this.enabled = enabled;
    if (this.viewInitialized) this.updateState();
  }

  @Input()
  set appStackedScrollMobileOnly(mobileOnly: boolean) {
    this.mobileOnly = mobileOnly;
    if (this.viewInitialized) this.updateState();
  }

  ngAfterViewInit(): void {
    this.viewInitialized = true;
    this.updateState();
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    if (this.listeningForResize) {
      window.removeEventListener('resize', this.updateHeaderHeight);
    }
    this.removeMobileBreakpointListener();
    this.element.nativeElement.classList.remove('scroll-preview');
    this.element.nativeElement.style.removeProperty('--stack-header-height');
  }

  private updateState(): void {
    if (this.enabled && this.mobileOnly) {
      this.mobileQuery ??= window.matchMedia('(max-width: 767px)');
      this.addMobileBreakpointListener();
    } else {
      this.removeMobileBreakpointListener();
    }

    const active = this.enabled && (!this.mobileOnly || this.mobileQuery?.matches === true);
    if (active === this.active) return;

    this.active = active;
    this.element.nativeElement.classList.toggle('scroll-preview', active);
    this.observeHeader();
  }

  private addMobileBreakpointListener(): void {
    if (this.listeningForMobileChange || !this.mobileQuery) return;
    if (typeof this.mobileQuery.addEventListener === 'function') {
      this.mobileQuery.addEventListener('change', this.updateForMobileBreakpoint);
      this.listeningForMobileChange = true;
    } else if (typeof this.mobileQuery.addListener === 'function') {
      this.mobileQuery.addListener(this.updateForMobileBreakpoint);
      this.usingLegacyMobileListener = true;
      this.listeningForMobileChange = true;
    }
  }

  private removeMobileBreakpointListener(): void {
    if (!this.listeningForMobileChange || !this.mobileQuery) return;
    if (this.usingLegacyMobileListener) {
      if (typeof this.mobileQuery.removeListener === 'function') {
        this.mobileQuery.removeListener(this.updateForMobileBreakpoint);
      }
    } else {
      if (typeof this.mobileQuery.removeEventListener === 'function') {
        this.mobileQuery.removeEventListener('change', this.updateForMobileBreakpoint);
      }
    }
    this.usingLegacyMobileListener = false;
    this.listeningForMobileChange = false;
  }

  private observeHeader(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
    if (this.listeningForResize) {
      window.removeEventListener('resize', this.updateHeaderHeight);
      this.listeningForResize = false;
    }
    if (!this.active) {
      this.header = undefined;
      this.element.nativeElement.style.removeProperty('--stack-header-height');
      return;
    }

    this.header = document.querySelector<HTMLElement>('.site-header') ?? undefined;
    if (!this.header) return;

    this.updateHeaderHeight();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', this.updateHeaderHeight);
      this.listeningForResize = true;
      return;
    }
    this.resizeObserver = new ResizeObserver(this.updateHeaderHeight);
    this.resizeObserver.observe(this.header);
  }
}
