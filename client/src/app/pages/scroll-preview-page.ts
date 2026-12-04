import { Component } from '@angular/core';
import { HomePageComponent } from './home-page';

/** A safe visual preview of the mobile sticky-stacking homepage treatment. */
@Component({
  selector: 'app-scroll-preview-page',
  standalone: true,
  imports: [HomePageComponent],
  styles: [':host { display: block; }'],
  template: '<app-home-page [stackedPreview]="true"></app-home-page>',
})
export class ScrollPreviewPageComponent {}
