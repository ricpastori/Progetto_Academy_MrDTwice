import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { PrimeNG } from 'primeng/config';

import { LanguageService, LANGUAGE_STORAGE_KEY } from './language-service';

describe('LanguageService', () => {
  beforeEach(() => {
    localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    document.documentElement.lang = 'it';
  });

  it('defaults to Italian and restores a saved English preference', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
    const language = TestBed.inject(LanguageService);

    expect(language.language()).toBe('en');
    expect(language.t('Chi siamo')).toBe('About us');
    expect(document.documentElement.lang).toBe('en');
  });

  it('switches the interface, document, PrimeNG messages and page title in both directions', () => {
    const language = TestBed.inject(LanguageService);
    const primeNG = TestBed.inject(PrimeNG);
    language.setPageTitle('Chi siamo | Mr D Twice');
    TestBed.tick();
    expect(language.language()).toBe('it');
    expect(primeNG.getTranslation('emptyMessage')).toBe('Nessun risultato trovato');

    language.setLanguage('en');
    TestBed.tick();
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(primeNG.getTranslation('emptyMessage')).toBe('No results found');
    expect(primeNG.getTranslation('aria').close).toBe('Close');
    expect(TestBed.inject(Title).getTitle()).toBe('About us | Mr D Twice');

    language.setLanguage('it');
    TestBed.tick();
    expect(language.t('Chi siamo')).toBe('Chi siamo');
    expect(document.documentElement.lang).toBe('it');
    expect(primeNG.getTranslation('aria').close).toBe('Chiudi');
    expect(TestBed.inject(Title).getTitle()).toBe('Chi siamo | Mr D Twice');
  });

  it('interpolates messages and preserves unknown names and user content', () => {
    const language = TestBed.inject(LanguageService);
    language.setLanguage('en');

    expect(language.t('Mi piace. Totale: {count}', { count: 12 })).toBe('Like. Total: 12');
    expect(language.t('luogo')).toBe('place');
    expect(language.t('luoghi')).toBe('places');
    expect(language.t('Musei')).toBe('Museums');
    expect(language.t('Fontana di Trevi')).toBe('Fontana di Trevi');
    expect(language.t('constructor')).toBe('constructor');
  });

  it('keeps switching when browser storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Storage blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage blocked');
    });
    const language = TestBed.inject(LanguageService);

    expect(language.language()).toBe('it');
    expect(() => language.setLanguage('en')).not.toThrow();
    expect(language.t('Regioni')).toBe('Regions');
    vi.restoreAllMocks();
  });
});
