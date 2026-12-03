import { HeroMediaComponent } from '../components/hero-media';
import { StorefrontSkeletonComponent } from '../components/storefront-skeleton';
import { StorefrontLoadingService } from '../services/storefront-loading.service';
import { CommonModule } from '@angular/common';
import { Component, computed, ElementRef, inject, Input, ViewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CategoryCardComponent } from '../components/category-card';
import { StoreService } from '../services/store.service';
import { CategoryService } from '../services/category.service';
import { ProductService } from '../services/product.service';
import { StackedScrollDirective } from '../directives/stacked-scroll.directive';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [HeroMediaComponent, StorefrontSkeletonComponent, CommonModule, RouterLink, CategoryCardComponent, StackedScrollDirective],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
})
export class HomePageComponent {
  /** Enables the mobile-only sticky-stacking treatment used by /scroll-preview. */
  @Input() stackedPreview = false;
  readonly network = inject(StorefrontLoadingService);
  private readonly store = inject(StoreService);
  private readonly productsApi = inject(ProductService);
  private readonly categoriesApi = inject(CategoryService);
  constructor() { this.productsApi.loadHomeProducts(); }
  retryProducts(): void { this.productsApi.loadHomeProducts(); }
  retryCategories(): void { this.categoriesApi.reload(); }

  readonly categories = this.store.categories;
  readonly featuredProducts = this.store.featuredProducts;
  readonly lang = this.store.lang;
  readonly currency = this.store.currency;
  readonly heroPoster = computed(() => this.store.storeSettings().hero?.posterUrl || '/logo-gold.png');
  readonly promoBanner = computed(() => this.store.storeSettings().promoBanner);
  readonly featuredCollection = computed(() => this.store.storeSettings().featuredCollection);
  readonly featuredCollectionLink = computed(() => {
    const link = this.featuredCollection()?.link;
    return !link || link === '/shop' ? '/catalog' : link;
  });

  @ViewChild('productCarousel') private productCarousel?: ElementRef<HTMLElement>;
  scrollProducts(direction: -1 | 1): void {
    const carousel = this.productCarousel?.nativeElement;
    if (!carousel) return;

    carousel.scrollBy({ left: direction * carousel.clientWidth * 0.8, behavior: 'smooth' });
  }
}
