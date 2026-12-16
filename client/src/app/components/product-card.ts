import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductColor } from '../data/product-colors';
import { Lang, Product } from '../models/store';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <article class="product-card" [class.out-of-stock]="outOfStock" [attr.dir]="lang === 'ar' ? 'rtl' : 'ltr'">
      <div class="product-visual">
        <a
          class="image-link"
          [routerLink]="['/product', product.slug]"
          [attr.aria-label]="product.name[lang]"
        >
          <img
            [src]="displayImage"
            [alt]="displayImageAlt"
            [class.image-swap]="imageSwap"
            loading="lazy"
          />
          <span class="stock-badge" *ngIf="outOfStock">{{ lang === 'ar' ? 'نفد المخزون' : 'Out of stock' }}</span>
          <span class="sale-badge" *ngIf="discountPercent && !outOfStock"
            >{{ discountPercent }}% {{ lang === 'ar' ? 'خصم' : 'OFF' }}</span
          >
        </a>
        <button
          type="button"
          class="favorite-button"
          [class.is-favorite]="wishlisted"
          [attr.aria-label]="
            wishlisted
              ? lang === 'ar'
                ? 'إزالة من المفضلة'
                : 'Remove from wishlist'
              : lang === 'ar'
                ? 'أضف إلى المفضلة'
                : 'Add to wishlist'
          "
          [attr.aria-pressed]="wishlisted"
          (click)="wishlistToggle.emit(product.id)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M20.8 8.7c0 5.5-8.8 11-8.8 11s-8.8-5.5-8.8-11A4.7 4.7 0 0 1 12 6.2a4.7 4.7 0 0 1 8.8 2.5Z"
            ></path>
          </svg>
        </button>
      </div>
      <div class="product-copy">
        <div class="product-meta">
          <span class="product-category">{{ categoryLabel }}</span>
        </div>
        <a class="product-name" [routerLink]="['/product', product.slug]">{{
          product.name[lang]
        }}</a>
        <div class="price-row">
          <span class="current-price">{{ product.price }} {{ currency }}</span>
          <span class="original-price" *ngIf="product.originalPrice"
            >{{ product.originalPrice }} {{ currency }}</span
          >
        </div>
        <div class="quick-actions">
          <div class="card-colours" *ngIf="product.colorOptions?.length" role="group" [attr.aria-label]="lang === 'ar' ? 'اختاري اللون' : 'Choose colour'">
            <span class="colour-label">
              {{ lang === 'ar' ? 'اللون' : 'Colour' }}:
              <strong>{{ selectedColour?.name?.[lang] || (lang === 'ar' ? 'اختاري اللون' : 'Choose a colour') }}</strong>
            </span>
            <div class="colour-options">
              <button
                *ngFor="let colour of product.colorOptions"
                type="button"
                class="colour-choice"
                [class.selected]="selectedColor === colour.hex"
                [attr.aria-label]="colour.name[lang]"
                [attr.aria-pressed]="selectedColor === colour.hex"
                [title]="colour.name[lang]"
                (click)="selectColor(colour.hex)"
              >
                <img
                  *ngIf="thumbnailImage(colour) as image; else missingThumbnail"
                  [src]="image"
                  [alt]="product.name[lang] + ' — ' + colour.name[lang]"
                  loading="lazy"
                />
                <ng-template #missingThumbnail><span class="thumbnail-fallback">{{ colour.name[lang] }}</span></ng-template>
              </button>
            </div>
          </div>
          <button type="button" class="add-button" [disabled]="outOfStock || (!!product.colorOptions?.length && !selectedColor)" (click)="requestAddToCart()">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 8h14l1 12H4L5 8Z"></path>
              <path d="M9 9V6a3 3 0 0 1 6 0v3"></path>
            </svg>
            {{ outOfStock ? (lang === 'ar' ? 'نفد المخزون' : 'Out of stock') : (product.colorOptions?.length && !selectedColor ? (lang === 'ar' ? 'اختاري اللون أولًا' : 'Choose a colour') : (lang === 'ar' ? 'أضف إلى السلة' : 'Add to bag')) }}
          </button>
        </div>
        <p class="product-description">{{ product.shortDescription[lang] }}</p>
      </div>
    </article>
  `,
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
      }

      .product-card {
        position: relative;
        height: 100%;
        background: transparent;
      }

      .product-card:hover {
        transform: none;
        box-shadow: none;
      }

      .stock-badge { position: absolute; inset-block-start: .85rem; inset-inline-start: .85rem; padding: .5rem .7rem; border-radius: .35rem; background: var(--brand-burgundy); color: #fffdf9; font-size: .75rem; font-weight: 700; }
      .out-of-stock .image-link img { opacity: .75; }
      .add-button:disabled { background: #e9e2db; color: #74665c; cursor: not-allowed; }

      .product-visual {
        position: relative;
        overflow: hidden;
        aspect-ratio: 0.82;
        border-radius: 0.25rem;
        background: #f1efeb;
      }

      .image-link,
      .image-link img {
        display: block;
        width: 100%;
        height: 100%;
      }

      .image-link img {
        object-fit: cover;
        transition: transform 650ms cubic-bezier(0.2, 0.7, 0.2, 1);
      }

      .image-link img.image-swap {
        animation: product-image-swap 260ms ease-out;
      }

      @keyframes product-image-swap {
        from { opacity: 0.36; transform: scale(1.018); }
        to { opacity: 1; transform: scale(1); }
      }

      .product-card:hover .image-link img {
        transform: scale(1.045);
      }

      .sale-badge {
        position: absolute;
        top: 0.8rem;
        left: 0.8rem;
        padding: 0.45rem 0.6rem;
        background: var(--brand-burgundy);
        color: #faf7f1;
        font-size: 0.65rem;
        letter-spacing: 0.06em;
      }

      .favorite-button {
        position: absolute;
        top: 0.7rem;
        right: 0.7rem;
        display: grid;
        width: 2.4rem;
        height: 2.4rem;
        place-items: center;
        border: 0;
        border-radius: 50%;
        background: rgba(250, 247, 241, 0.92);
        color: var(--brand-burgundy);
        cursor: pointer;
      }

      .favorite-button svg {
        width: 1.2rem;
        height: 1.2rem;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.6;
      }

      .favorite-button.is-favorite svg {
        fill: var(--brand-burgundy);
      }

      .quick-actions {
        display: grid;
        grid-template-rows: 3.7rem 2.75rem;
        gap: 0.55rem;
        min-height: 7rem;
        margin-top: 0.35rem;
      }

      .quick-actions > .add-button:only-child {
        grid-row: 2;
      }

      .card-colours {
        display: grid;
        gap: 0.35rem;
      }

      .colour-label {
        color: #82776e;
        font-size: 0.63rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }

      .colour-label strong {
        color: #574b44;
        font-weight: 800;
        letter-spacing: 0;
        text-transform: none;
      }

      .colour-options {
        display: flex;
        flex-wrap: nowrap;
        gap: 0.25rem;
        min-width: 0;
        overflow-x: auto;
        padding: 0;
        scrollbar-width: none;
      }

      .colour-options::-webkit-scrollbar { display: none; }

      .colour-choice {
        display: grid;
        flex: 0 0 auto;
        place-items: center;
        width: 2.5rem;
        height: 2.5rem;
        padding: 0;
        overflow: hidden;
        border: 1px solid #ddd4ca;
        border-radius: 0.25rem;
        background: #f4f0eb;
        cursor: pointer;
      }

      .colour-choice img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
      }

      .thumbnail-fallback {
        display: -webkit-box;
        max-width: 100%;
        overflow: hidden;
        color: #574b44;
        font-size: 0.55rem;
        font-weight: 700;
        line-height: 1.2;
        text-align: center;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
      }

      .colour-choice.selected {
        border-color: var(--brand-burgundy);
        box-shadow: 0 0 0 1px var(--brand-burgundy);
      }

      .colour-choice:focus-visible {
        outline: 2px solid var(--brand-burgundy);
        outline-offset: 3px;
      }

      .add-button {
        display: flex;
        width: 100%;
        min-height: 2.75rem;
        align-items: center;
        justify-content: center;
        gap: 0.55rem;
        border: 0;
        border-radius: 0.35rem;
        background: var(--brand-burgundy);
        color: #faf7f1;
        cursor: pointer;
        font: inherit;
        font-size: 0.78rem;
        font-weight: 700;
      }

      .add-button:hover {
        background: #4f1726;
      }

      .add-button svg {
        width: 1rem;
        height: 1rem;
        fill: none;
        stroke: currentColor;
        stroke-linecap: round;
        stroke-linejoin: round;
        stroke-width: 1.6;
      }

      .product-copy {
        display: grid;
        gap: 0.35rem;
        padding: 0.8rem 0 0;
      }

      .product-meta,
      .price-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
      }

      .product-category {
        color: #82776e;
        font-size: 0.65rem;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }

      .product-name {
        display: -webkit-box;
        min-height: 2.52rem;
        overflow: hidden;
        color: #29221f;
        font-family: var(--font-sans);
        font-size: 0.9rem;
        font-weight: 700;
        line-height: 1.4;
        text-decoration: none;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
      }

      .product-name:hover {
        color: var(--brand-burgundy);
      }

      .product-description {
        display: none;
      }

      .price-row {
        min-height: 1.35rem;
        padding: 0;
        justify-content: flex-start;
      }

      .current-price {
        color: var(--brand-burgundy);
        font-size: 0.96rem;
        font-weight: 800;
        letter-spacing: 0.01em;
      }

      .original-price {
        color: #9a918a;
        font-size: 0.72rem;
        text-decoration: line-through;
      }

      @media (max-width: 760px) {
        .product-copy {
          gap: 0.38rem;
          padding-top: 0.65rem;
        }

        .product-meta { display: none; }
        .product-name { min-height: 2.48rem; font-size: 0.88rem; }
        .product-description { display: none; }
        .price-row { width: auto; }
        .quick-actions {
          grid-template-rows: 3.45rem 2.65rem;
          gap: 0.5rem;
          min-height: 6.6rem;
          margin-top: 0.18rem;
        }
        .colour-choice { width: 2.35rem; height: 2.35rem; }
        .add-button { min-height: 2.65rem; font-size: 0.75rem; }
      }

      @media (prefers-reduced-motion: reduce) {
        .image-link img,
        .product-name {
          transition: none;
        }

        .image-link img.image-swap { animation: none; }
      }
    `,
  ],
})
export class ProductCardComponent implements OnChanges {
  @Input({ required: true }) product!: Product;
  @Input() lang: Lang = 'ar';
  @Input() currency = 'EGP';
  @Input() categoryLabel = '';
  @Input() wishlisted = false;
  @Output() wishlistToggle = new EventEmitter<string>();
  @Output() addToCart = new EventEmitter<{ productId: string; color?: string }>();
  selectedColor = '';
  imageSwap = false;
  private imageSwapTimer?: ReturnType<typeof setTimeout>;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['product']) {
      this.selectedColor = '';
      this.imageSwap = false;
    }
  }

  get outOfStock(): boolean { return !(this.product.stock > 0); }
  get displayImage(): string {
    const selectedColorIndex = this.product.colorOptions?.findIndex((color) => color.hex === this.selectedColor) ?? -1;
    return this.product.images[selectedColorIndex] ?? this.product.images[0] ?? '';
  }
  get displayImageAlt(): string {
    const selectedColor = this.product.colorOptions?.find((color) => color.hex === this.selectedColor);
    return selectedColor ? `${this.product.name[this.lang]} — ${selectedColor.name[this.lang]}` : this.product.name[this.lang];
  }
  get selectedColour(): ProductColor | undefined {
    return this.product.colorOptions?.find((color) => color.hex === this.selectedColor);
  }
  thumbnailImage(color: ProductColor): string | undefined {
    const colorIndex = this.product.colorOptions?.findIndex((option) => option.hex === color.hex) ?? -1;
    return colorIndex >= 0 ? this.product.images[colorIndex] : undefined;
  }
  selectColor(color: string): void {
    if (this.selectedColor === color) return;
    this.selectedColor = color;
    this.imageSwap = false;
    if (this.imageSwapTimer) clearTimeout(this.imageSwapTimer);
    this.imageSwapTimer = setTimeout(() => {
      this.imageSwap = true;
      this.imageSwapTimer = setTimeout(() => this.imageSwap = false, 260);
    });
  }
  requestAddToCart(): void {
    if (!this.outOfStock && (!this.product.colorOptions?.length || this.selectedColor)) {
      this.addToCart.emit({ productId: this.product.id, color: this.selectedColor || undefined });
    }
  }

  get discountPercent(): number {
    if (!this.product.originalPrice || this.product.originalPrice <= this.product.price) {
      return 0;
    }

    return Math.round((1 - this.product.price / this.product.originalPrice) * 100);
  }
}
