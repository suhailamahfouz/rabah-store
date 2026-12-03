import { CommonModule } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StoreService } from '../services/store.service';

@Component({
  selector: 'app-cart-notification',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <ng-container *ngIf="store.cartNotification() as notification">
      <button
        class="mini-cart-backdrop"
        type="button"
        [attr.aria-label]="store.lang() === 'ar' ? 'إغلاق سلة التسوق المصغرة' : 'Close mini cart'"
        (click)="dismiss()"
      ></button>

      <aside
        class="mini-cart-drawer"
        role="dialog"
        aria-modal="true"
        tabindex="-1"
        [attr.dir]="store.lang() === 'ar' ? 'rtl' : 'ltr'"
        [attr.aria-label]="store.lang() === 'ar' ? 'تمت الإضافة إلى السلة' : 'Added to your cart'"
        (keydown.escape)="dismiss()"
      >
        <header class="mini-cart-header">
          <div>
            <p class="mini-cart-kicker">{{ store.lang() === 'ar' ? 'تمت الإضافة إلى السلة' : 'Added to your cart' }}</p>
            <h2>{{ store.lang() === 'ar' ? 'سلة التسوق' : 'Shopping bag' }}</h2>
          </div>
          <button
            class="mini-cart-close"
            type="button"
            autofocus
            (click)="dismiss()"
            [attr.aria-label]="store.lang() === 'ar' ? 'إغلاق' : 'Close'"
          >
            ×
          </button>
        </header>

        <div class="mini-cart-success" role="status" aria-live="polite">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"></path></svg>
          <span>{{ store.lang() === 'ar' ? 'المنتج محفوظ في سلتك' : 'Your item is saved in your bag' }}</span>
        </div>

        <article class="mini-cart-item" *ngIf="addedProduct() as product; else productUnavailable">
          <div class="mini-cart-image">
            <img *ngIf="product.images[0]; else imagePlaceholder" [src]="product.images[0]" [alt]="product.name[store.lang()]" />
            <ng-template #imagePlaceholder><span aria-hidden="true">R</span></ng-template>
          </div>
          <div class="mini-cart-copy">
            <strong>{{ product.name[store.lang()] }}</strong>
            <p *ngIf="notification.color" class="mini-cart-colour">
              <span [style.background-color]="notification.color" aria-hidden="true"></span>
              {{ store.lang() === 'ar' ? 'اللون:' : 'Colour:' }} {{ store.colorName(product, notification.color) }}
            </p>
            <div class="mini-cart-price">
              <span>{{ product.price }} {{ store.currency() }}</span>
              <small>{{ store.lang() === 'ar' ? 'الكمية' : 'Qty' }} {{ notification.quantity }}</small>
            </div>
          </div>
        </article>

        <ng-template #productUnavailable>
          <p class="mini-cart-item-unavailable">{{ notification.productName }}</p>
        </ng-template>

        <div class="mini-cart-summary">
          <span>{{ store.lang() === 'ar' ? 'إجمالي السلة' : 'Cart subtotal' }}</span>
          <strong>{{ store.subtotal }} {{ store.currency() }}</strong>
        </div>

        <a routerLink="/checkout" class="mini-cart-checkout" (click)="dismiss()">
          {{ store.lang() === 'ar' ? 'إتمام الطلب' : 'Proceed to checkout' }}
          <span aria-hidden="true">←</span>
        </a>
        <button type="button" class="mini-cart-continue" (click)="dismiss()">
          {{ store.lang() === 'ar' ? 'متابعة التسوق' : 'Continue shopping' }}
        </button>
      </aside>
    </ng-container>
  `,
  styles: [`
    :host { display: contents; }
    .mini-cart-backdrop {
      position: fixed;
      z-index: 90;
      inset: 0;
      border: 0;
      background: rgb(35 27 24 / 0.42);
      cursor: default;
      animation: mini-cart-backdrop-in 180ms ease-out;
    }
    .mini-cart-drawer {
      position: fixed;
      z-index: 91;
      inset-block: 0;
      inset-inline-end: 0;
      display: flex;
      box-sizing: border-box;
      width: min(25.5rem, 100vw);
      flex-direction: column;
      overflow-y: auto;
      padding: max(1.25rem, env(safe-area-inset-top)) max(1.25rem, env(safe-area-inset-right)) max(1.4rem, env(safe-area-inset-bottom)) max(1.25rem, env(safe-area-inset-left));
      border-inline-start: 1px solid #ded4cb;
      background: #fffdf9;
      box-shadow: -18px 0 48px rgb(42 29 24 / 0.22);
      color: #312925;
      animation: mini-cart-drawer-in 220ms cubic-bezier(.2, .8, .2, 1);
    }
    .mini-cart-header {
      display: flex;
      align-items: start;
      justify-content: space-between;
      gap: 1rem;
      padding-bottom: 1.25rem;
      border-bottom: 1px solid #e9dfd7;
    }
    .mini-cart-header > div,
    .mini-cart-summary > span { min-width: 0; }
    .mini-cart-kicker {
      margin: 0 0 .35rem;
      color: #5b7d65;
      font-size: .73rem;
      font-weight: 700;
      letter-spacing: .055em;
      text-transform: uppercase;
    }
    .mini-cart-header h2 {
      margin: 0;
      font-family: Georgia, 'Times New Roman', serif;
      font-size: 1.6rem;
      font-weight: 400;
      line-height: 1;
    }
    .mini-cart-close {
      display: grid;
      width: 2.35rem;
      height: 2.35rem;
      flex: 0 0 auto;
      place-items: center;
      padding: 0;
      border: 1px solid #d8cec5;
      border-radius: 50%;
      background: transparent;
      color: #3c312d;
      font-size: 1.45rem;
      line-height: 1;
      cursor: pointer;
    }
    .mini-cart-close:hover { background: #f3ece6; }
    .mini-cart-success {
      display: flex;
      align-items: center;
      gap: .55rem;
      margin: 1.15rem 0;
      color: #29704a;
      font-size: .85rem;
    }
    .mini-cart-success svg {
      width: 1.15rem;
      height: 1.15rem;
      flex: 0 0 auto;
      fill: none;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 2.2;
    }
    .mini-cart-item {
      display: grid;
      grid-template-columns: 5.5rem minmax(0, 1fr);
      gap: .8rem;
      align-items: start;
      padding: 1rem 0;
      border-block: 1px solid #e9dfd7;
    }
    .mini-cart-image {
      display: grid;
      width: 5.5rem;
      aspect-ratio: .84;
      place-items: center;
      overflow: hidden;
      border-radius: .75rem;
      background: #eee6de;
      color: #80675a;
      font-family: Georgia, serif;
      font-size: 1.5rem;
    }
    .mini-cart-image img { display: block; width: 100%; height: 100%; object-fit: cover; }
    .mini-cart-copy { min-width: 0; }
    .mini-cart-copy strong {
      display: block;
      font-family: Georgia, 'Times New Roman', serif;
      font-size: 1rem;
      font-weight: 400;
      line-height: 1.35;
      overflow-wrap: anywhere;
    }
    .mini-cart-colour {
      display: flex;
      align-items: center;
      gap: .45rem;
      margin: .6rem 0 0;
      color: #6e635d;
      font-size: .79rem;
    }
    .mini-cart-colour span {
      width: .85rem;
      height: .85rem;
      flex: 0 0 auto;
      border: 1px solid #0002;
      border-radius: 50%;
    }
    .mini-cart-price {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: .65rem;
      margin-top: .9rem;
    }
    .mini-cart-price span { color: #402e29; font-size: .91rem; font-weight: 700; letter-spacing: .035em; }
    .mini-cart-price small { color: #756a63; font-size: .76rem; }
    .mini-cart-item-unavailable {
      margin: 0;
      padding: 1rem 0;
      border-block: 1px solid #e9dfd7;
      color: #5f534d;
    }
    .mini-cart-summary {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 1rem;
      padding: 1.25rem 0;
      color: #514640;
      font-size: .87rem;
    }
    .mini-cart-summary strong { color: #302723; font-size: 1.03rem; letter-spacing: .04em; }
    .mini-cart-checkout,
    .mini-cart-continue {
      display: flex;
      width: 100%;
      min-height: 3.35rem;
      align-items: center;
      justify-content: center;
      gap: .65rem;
      box-sizing: border-box;
      border-radius: .72rem;
      font: inherit;
      font-size: .91rem;
      line-height: 1.35;
      text-align: center;
      text-decoration: none;
      cursor: pointer;
    }
    .mini-cart-checkout {
      border: 1px solid #302924;
      background: #302924;
      color: #fffdf9;
    }
    .mini-cart-checkout span { font-size: 1.05rem; }
    [dir='rtl'] .mini-cart-checkout span { transform: rotate(180deg); }
    .mini-cart-checkout:hover { background: #4b3b33; }
    .mini-cart-continue {
      margin-top: .65rem;
      border: 1px solid #d8cec5;
      background: transparent;
      color: #463a35;
    }
    .mini-cart-continue:hover { background: #f3ece6; }
    .mini-cart-close:focus-visible,
    .mini-cart-checkout:focus-visible,
    .mini-cart-continue:focus-visible { outline: 2px solid #651d32; outline-offset: 3px; }
    @keyframes mini-cart-backdrop-in { from { opacity: 0; } to { opacity: 1; } }
    @keyframes mini-cart-drawer-in { from { transform: translateX(100%); } to { transform: translateX(0); } }
    [dir='rtl'].mini-cart-drawer { animation-name: mini-cart-drawer-in-rtl; box-shadow: 18px 0 48px rgb(42 29 24 / 0.22); }
    @keyframes mini-cart-drawer-in-rtl { from { transform: translateX(-100%); } to { transform: translateX(0); } }
    @media (max-width: 560px) {
      .mini-cart-drawer {
        width: min(23.5rem, 100vw);
        padding: max(1rem, env(safe-area-inset-top)) max(.9rem, env(safe-area-inset-right)) max(1rem, env(safe-area-inset-bottom)) max(.9rem, env(safe-area-inset-left));
      }
      .mini-cart-header { padding-bottom: .95rem; }
      .mini-cart-kicker { margin-bottom: .25rem; font-size: .65rem; }
      .mini-cart-header h2 { font-size: 1.38rem; }
      .mini-cart-close { width: 2rem; height: 2rem; font-size: 1.2rem; }
      .mini-cart-success { margin: .85rem 0; font-size: .77rem; }
      .mini-cart-item { grid-template-columns: 4.6rem minmax(0, 1fr); gap: .7rem; padding: .8rem 0; }
      .mini-cart-image { width: 4.6rem; border-radius: .6rem; }
      .mini-cart-copy strong { font-size: .91rem; }
      .mini-cart-colour { gap: .35rem; margin-top: .4rem; font-size: .71rem; }
      .mini-cart-colour span { width: .7rem; height: .7rem; }
      .mini-cart-price { margin-top: .55rem; }
      .mini-cart-price span { font-size: .8rem; }
      .mini-cart-price small { font-size: .69rem; }
      .mini-cart-summary { padding: .9rem 0; font-size: .78rem; }
      .mini-cart-summary strong { font-size: .9rem; }
      .mini-cart-checkout,
      .mini-cart-continue { min-height: 3rem; font-size: .82rem; }
    }
    @media (max-width: 360px) {
      .mini-cart-drawer { padding-inline: .7rem; }
      .mini-cart-item { grid-template-columns: 4.15rem minmax(0, 1fr); gap: .6rem; }
      .mini-cart-image { width: 4.15rem; }
      .mini-cart-copy strong { font-size: .85rem; }
      .mini-cart-checkout,
      .mini-cart-continue { font-size: .76rem; }
    }
    @media (prefers-reduced-motion: reduce) {
      .mini-cart-backdrop, .mini-cart-drawer { animation: none; }
    }
  `],
})
export class CartNotificationComponent {
  readonly store = inject(StoreService);
  readonly addedProduct = computed(() => {
    const notification = this.store.cartNotification();
    return notification ? this.store.getProductById(notification.productId) : undefined;
  });

  dismiss(): void {
    this.store.dismissCartNotification();
  }
}
