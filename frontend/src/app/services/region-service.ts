import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { catchError, of } from 'rxjs';
import { localizedCollection } from './localized-collection';

export interface Region {
  id: string;
  name: string;
  description: string;
  image: string;
  canonical_name?: string;
}

export interface RegionContentsCount {
  id: string;
  count: number;
}

@Injectable({
  providedIn: 'root',
})
export class RegionService {
  private http = inject(HttpClient);
  private apiUrl = 'http://localhost:8080/api/region';

  private readonly collection = localizedCollection<Region>(
    this.apiUrl,
    'Errore nel recupero delle regioni',
  );
  readonly regions = this.collection.items;
  readonly loading = this.collection.loading;
  readonly loaded = this.collection.loaded;
  readonly error = this.collection.error;

  // Stato separato per i conteggi: la lista regioni e i count arrivano da API diverse.
  private readonly _regionsContentsCount = signal<RegionContentsCount[]>([]);
  readonly regionsContentsCount = this._regionsContentsCount.asReadonly();

  private readonly _contentsCountLoading = signal(false);
  readonly contentsCountLoading = this._contentsCountLoading.asReadonly();

  private readonly _contentsCountLoaded = signal(false);
  readonly contentsCountLoaded = this._contentsCountLoaded.asReadonly();

  private readonly _contentsCountError = signal<string | null>(null);
  readonly contentsCountError = this._contentsCountError.asReadonly();

  getRegions() {
    this.collection.load();
  }

  getRegionsContentsCount() {
    // Evita chiamate duplicate anche per il conteggio dei contenuti.
    if (this._contentsCountLoaded() || this._contentsCountLoading()) return;

    this._contentsCountLoading.set(true);
    this._contentsCountError.set(null);

    this.http
      .get<RegionContentsCount[]>(`${this.apiUrl}/contents-count`)
      .pipe(
        catchError((err) => {
          console.error('Errore recupero conteggio contenuti regioni', err);
          this._contentsCountError.set('Errore nel recupero del conteggio dei contenuti');

          // Se il conteggio non arriva, le card mostreranno 0 invece di rompere la pagina.
          return of([]);
        }),
      )
      .subscribe({
        next: (data) => {
          this._regionsContentsCount.set(Array.isArray(data) ? data : []);
          this._contentsCountLoaded.set(true);
          this._contentsCountLoading.set(false);
        },
      });
  }

  getRegionContentsCount(regionId: string): number {
    return this._regionsContentsCount().find((item) => item.id === regionId)?.count ?? 0;
  }
}
