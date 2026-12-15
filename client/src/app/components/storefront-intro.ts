import { Component, DestroyRef, inject, signal } from '@angular/core';

const INTRO_DURATION_MS = 1_500;
const INTRO_EXIT_DURATION_MS = 180;

@Component({
  selector: 'app-storefront-intro',
  template: `@if (visible()) {
    <div class="backend-splash" [class.is-leaving]="leaving()" role="status" aria-label="جاري تجهيز المتجر">
      <div class="icons" aria-hidden="true">
        <svg viewBox="0 0 64 64"><path d="M15 24h34l4 30H11l4-30ZM23 26V18a9 9 0 0 1 18 0v8M19 33v4m26-4v4"/></svg>
        <svg viewBox="0 0 64 64"><path d="m22 17 5-7h10l5 7-10 11-10-11Zm0 0h20M27 10l5 18 5-18"/><circle cx="32" cy="41" r="15"/></svg>
        <svg viewBox="0 0 64 64"><path d="M5 29 9 18h11m39 11-4-11H44M27 33c3-4 7-4 10 0M5 29h22v8a9 9 0 0 1-22 0v-8Zm32 0h22v8Z"/></svg>
        <svg viewBox="0 0 64 64"><path d="M13 18h37v35H13a5 5 0 0 1-5-5V19a5 5 0 0 1 4-5l31-6v10M8 23h42M42 32h13v12H42a6 6 0 0 1 0-12Z"/><path d="M44 38h1"/></svg>
      </div>
    </div>
  }`,
  styles: [`
    :host{display:contents}
    .backend-splash{position:fixed;z-index:1000;inset:0;display:grid;place-items:center;background:#f3f3f2;pointer-events:none}
    .icons{display:flex;gap:clamp(14px,5vw,32px);align-items:center;padding:24px}
    svg{width:clamp(42px,12vw,64px);fill:none;stroke:#171717;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;animation:pulse 1.65s ease-in-out infinite both}
    svg:nth-child(2){animation-delay:.14s}svg:nth-child(3){animation-delay:.28s}svg:nth-child(4){animation-delay:.42s}
    .backend-splash.is-leaving{animation:exit ${INTRO_EXIT_DURATION_MS}ms ease forwards}
    @keyframes pulse{0%,100%{opacity:.34;transform:translateY(4px)}45%{opacity:1;transform:translateY(0)}}
    @keyframes exit{to{opacity:0}}
    @media(prefers-reduced-motion:reduce){svg,.backend-splash.is-leaving{animation:none}}
  `],
})
export class StorefrontIntroComponent {
  readonly visible = signal(true);
  readonly leaving = signal(false);

  constructor() {
    const startedAt = Number(document.documentElement.dataset['storefrontIntroStartedAt']);
    const elapsed = Number.isFinite(startedAt)
      ? Math.max(0, performance.now() - startedAt)
      : 0;
    const remaining = Math.max(0, INTRO_DURATION_MS - elapsed);

    if (remaining === 0) {
      this.visible.set(false);
      return;
    }

    const exitTimer = setTimeout(() => this.leaving.set(true), Math.max(0, remaining - INTRO_EXIT_DURATION_MS));
    const removeTimer = setTimeout(() => this.visible.set(false), remaining);
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(exitTimer);
      clearTimeout(removeTimer);
    });
  }
}
