import { DOCUMENT } from '@angular/common';
import { effect, inject, Injectable, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { PrimeNG } from 'primeng/config';

import { EN_MESSAGES } from '../i18n/en';

export type Language = 'it' | 'en';
export const LANGUAGE_STORAGE_KEY = 'mrdtwice-language';

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  private readonly primeNG = inject(PrimeNG);
  private readonly title = inject(Title);
  private readonly defaultPrimeTranslation = {
    ...this.primeNG.translation,
    aria: { ...this.primeNG.translation.aria },
  };
  private readonly selectedLanguage = signal<Language>(this.readSavedLanguage());
  private readonly pageTitle = signal('');

  readonly language = this.selectedLanguage.asReadonly();

  constructor() {
    this.applyLanguage();
    effect(() => {
      const title = this.pageTitle();
      if (title) this.title.setTitle(this.t(title));
    });
  }

  setLanguage(language: Language): void {
    if (language !== 'it' && language !== 'en') return;
    this.selectedLanguage.set(language);
    this.applyLanguage();
    try {
      this.document.defaultView?.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // The interface still works when browser storage is unavailable.
    }
  }

  t(message: string, params: Record<string, string | number> = {}): string {
    const translated =
      this.language() === 'en' && Object.hasOwn(EN_MESSAGES, message)
        ? EN_MESSAGES[message]
        : message;
    return translated.replace(/\{(\w+)\}/g, (match, key: string) =>
      params[key] === undefined ? match : String(params[key]),
    );
  }

  locale(): string {
    return this.language() === 'en' ? 'en-GB' : 'it-IT';
  }

  setPageTitle(title: string): void {
    this.pageTitle.set(title);
  }

  private readSavedLanguage(): Language {
    try {
      return this.document.defaultView?.localStorage.getItem(LANGUAGE_STORAGE_KEY) === 'en'
        ? 'en'
        : 'it';
    } catch {
      return 'it';
    }
  }

  private applyLanguage(): void {
    const italian = this.language() === 'it';
    this.document.documentElement.lang = this.language();
    this.primeNG.setTranslation({
      ...this.defaultPrimeTranslation,
      ...(italian
        ? {
            accept: 'Sì',
            reject: 'No',
            choose: 'Scegli',
            upload: 'Carica',
            cancel: 'Annulla',
            clear: 'Cancella',
            apply: 'Applica',
            pending: 'In attesa',
            completed: 'Completato',
            emptyMessage: 'Nessun risultato trovato',
            emptyFilterMessage: 'Nessun risultato trovato',
            emptySearchMessage: 'Nessun risultato trovato',
            searchMessage: 'Risultati disponibili',
            selectionMessage: '{0} elementi selezionati',
            emptySelectionMessage: 'Nessun elemento selezionato',
            fileChosenMessage: 'File',
            noFileChosenMessage: 'Nessun file selezionato',
          }
        : {}),
      aria: {
        ...this.defaultPrimeTranslation.aria,
        ...(italian
          ? {
              close: 'Chiudi',
              navigation: 'Navigazione',
              removeLabel: 'Rimuovi',
              browseFiles: 'Sfoglia file',
              listLabel: 'Elenco opzioni',
              selectAll: 'Tutti gli elementi selezionati',
              unselectAll: 'Nessun elemento selezionato',
            }
          : {}),
      },
    });
  }
}

@Injectable()
export class LocalizedTitleStrategy extends TitleStrategy {
  private readonly i18n = inject(LanguageService);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const title = this.buildTitle(snapshot);
    if (title) this.i18n.setPageTitle(title);
  }
}
