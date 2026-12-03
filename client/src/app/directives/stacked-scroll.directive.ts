import { AfterViewInit, Directive, ElementRef, HostBinding, Input, OnDestroy } from '@angular/core';

@Directive({
  selector: '[appStackedScroll]',
  standalone: true,
})
export class StackedScrollDirective implements AfterViewInit, OnDestroy {
  private enabled = false;
  private viewInitialized = false;
  private header?: HTMLElement;
  private resizeObserver?: ResizeObserver;
  private listeningForResize = false;
  private readonly updateHeaderHeight = (): void => {
    if (!this.header) return;
    this.element.nativeElement.style.setProperty(
      '--scroll-preview-header-height',
      `${this.header.getBoundingClientRect().height}px`,
    );
  };

  constructor(private readonly element: ElementRef<HTMLElement>) {}

  @Input()
  set appStackedScroll(enabled: boolean) {
    this.enabled = enabled;
    if (this.viewInitialized) this.observeHeader();
  }

  get appStackedScroll(): boolean {
    return this.enabled;
  }

  @HostBinding('class.scroll-preview')
  get isEnabled(): boolean {
    return this.enabled;
  }

  ngAfterViewInit(): void {
    this.viewInitialized = true;
    this.observeHeader();
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    if (this.listeningForResize) {
      window.removeEventListener('resize', this.updateHeaderHeight);
    }
    this.element.nativeElement.style.removeProperty('--scroll-preview-header-height');
  }

  private observeHeader(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
    if (this.listeningForResize) {
      window.removeEventListener('resize', this.updateHeaderHeight);
      this.listeningForResize = false;
    }
    if (!this.enabled) {
      this.header = undefined;
      this.element.nativeElement.style.removeProperty('--scroll-preview-header-height');
      return;
    }

    this.header = document.querySelector<HTMLElement>('.site-header') ?? undefined;
    if (!this.header) {
      throw new Error('The stacked scroll preview requires the site header.');
    }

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
