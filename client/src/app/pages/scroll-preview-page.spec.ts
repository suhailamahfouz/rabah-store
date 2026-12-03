import { routes } from '../app.routes';
import { HomePageComponent } from './home-page';

describe('scroll preview route', () => {
  it('keeps the current homepage at the root and exposes sticky stacking only in preview', () => {
    expect(routes.find((route) => route.path === '')?.component).toBe(HomePageComponent);
    expect(routes.find((route) => route.path === 'scroll-preview')?.loadComponent).toBeTypeOf('function');
  });
});
