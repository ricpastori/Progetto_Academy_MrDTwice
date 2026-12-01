import { HttpClient } from '@angular/common/http';
import { DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { Subscription } from 'rxjs';
import { Language, LanguageService } from './language-service';

// Ogni collezione già richiesta segue la lingua. La richiesta precedente viene annullata.
export function localizedCollection<T>(url: string, errorMessage: string) {
  const http = inject(HttpClient);
  const i18n = inject(LanguageService);
  const destroyRef = inject(DestroyRef);
  const items = signal<T[]>([]);
  const loading = signal(false);
  const loaded = signal(false);
  const error = signal<string | null>(null);
  let requested = false;
  let activeLanguage: Language | undefined;
  let subscription: Subscription | undefined;

  function load() {
    requested = true;
    const language = i18n.language();
    if (activeLanguage === language && (loading() || loaded())) return;
    subscription?.unsubscribe();
    activeLanguage = language;
    loading.set(true);
    loaded.set(false);
    error.set(null);
    items.set([]);
    subscription = http.get<T[]>(url, { params: { lang: language } }).subscribe({
      next: (data) => {
        items.set(Array.isArray(data) ? data : []);
        loaded.set(true);
        loading.set(false);
      },
      error: () => {
        error.set(errorMessage);
        loading.set(false);
      },
    });
  }

  effect(() => {
    i18n.language();
    if (requested) untracked(load);
  });
  destroyRef.onDestroy(() => subscription?.unsubscribe());

  return {
    items: items.asReadonly(),
    loading: loading.asReadonly(),
    loaded: loaded.asReadonly(),
    error: error.asReadonly(),
    load,
  };
}
