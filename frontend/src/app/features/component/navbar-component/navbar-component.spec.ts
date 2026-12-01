import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { NavbarComponent } from './navbar-component';
import { LANGUAGE_STORAGE_KEY } from '../../../services/language-service';

describe('NavbarComponent', () => {
  let component: NavbarComponent;
  let fixture: ComponentFixture<NavbarComponent>;

  beforeEach(async () => {
    localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(NavbarComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    document.documentElement.lang = 'it';
  });

  it('switches desktop and mobile labels using the PrimeNG language control', async () => {
    const element: HTMLElement = fixture.nativeElement;
    const actions = element.querySelector('.mrd-navbar__actions')!;
    const english = [
      ...actions.querySelectorAll<HTMLElement>('p-selectbutton [role="button"]'),
    ].find((button) => button.textContent?.trim() === 'EN')!;

    english.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
    await fixture.whenStable();

    expect(element.querySelector('.mrd-navbar__navigation')?.textContent).toContain('About us');
    expect(actions.querySelector('p-button')?.textContent).toContain('+ Add');
    expect(english.getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');

    element.querySelector<HTMLButtonElement>('.mrd-navbar__hamburger')!.click();
    await fixture.whenStable();
    const mobile = element.querySelector('.mrd-navbar__mobile-actions')!;
    expect(mobile.textContent).toContain('+ Add');
    const italian = [
      ...mobile.querySelectorAll<HTMLElement>('p-selectbutton [role="button"]'),
    ].find((button) => button.textContent?.trim() === 'IT')!;
    italian.click();
    await fixture.whenStable();

    expect(actions.querySelector('p-button')?.textContent).toContain('+ Aggiungi');
    expect(element.querySelector('.mrd-navbar__navigation')?.textContent).toContain('Chi siamo');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('uses native navigation links and identifies the current page', () => {
    const element: HTMLElement = fixture.nativeElement;
    const navigation = element.querySelector<HTMLElement>(
      'nav.mrd-navbar__navigation[aria-label="Navigazione principale"]',
    );

    expect(navigation).not.toBeNull();
    expect(navigation?.querySelectorAll('ul > li > a')).toHaveLength(3);
    expect(navigation?.querySelector('[role="tab"]')).toBeNull();
    expect(navigation?.querySelector('a[aria-current="page"]')?.textContent).toContain('Home');
  });
});
