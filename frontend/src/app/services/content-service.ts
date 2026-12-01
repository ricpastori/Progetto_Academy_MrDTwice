import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { catchError, of, switchMap } from 'rxjs';
import { LanguageService } from './language-service';

export interface Content {
  id: string;
  region_id: string;
  tag_id: string;
  sub_tag_id: string;
  city: string;
  city_key?: string;
  place: string;
  image_url: string;
  description: string;
  likes: number;
  dislikes: number;
  created_at: string;
}

@Injectable({ providedIn: 'root' })
export class ContentService {
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(LanguageService);
  private readonly languageChanges = toObservable(this.i18n.language);
  private readonly apiUrl = 'http://localhost:8080/api/content';

  // switchMap annulla la risposta della lingua precedente, anche con cambi rapidi.
  // Il recupero degli errori resta interno: un cambio lingua successivo può riprovare.
  private watch<T>(path: string, fallback: T, params = new HttpParams()) {
    return this.languageChanges.pipe(
      switchMap((language) =>
        this.http
          .get<T>(`${this.apiUrl}${path}`, {
            params: params.set('lang', language),
          })
          .pipe(catchError(() => of(fallback))),
      ),
    );
  }

  getContent() {
    return this.watch<Content[]>('', []);
  }
  getContentById(id: string) {
    return this.watch<Content | null>(`/${encodeURIComponent(id)}`, null);
  }
  getContentByRegion(regionId: string) {
    return this.watch<Content[]>('', [], new HttpParams().set('regionId', regionId));
  }
  getContentByRegionAndTag(regionId: string, tagId: string) {
    return this.watch<Content[]>(
      '',
      [],
      new HttpParams().set('regionId', regionId).set('tagId', tagId),
    );
  }
  getLatestContentByRegion() {
    return this.watch<Content[]>('/latest-by-region', []);
  }
  getMostLikedContentByRegion() {
    return this.watch<Content[]>('/top-liked-by-region', []);
  }
  addLike(id: string) {
    const params = new HttpParams().set('id', id).set('lang', this.i18n.language());
    return this.http.post<Content>(`${this.apiUrl}/like`, {}, { params });
  }
  addDislike(id: string) {
    const params = new HttpParams().set('id', id).set('lang', this.i18n.language());
    return this.http.post<Content>(`${this.apiUrl}/dislike`, {}, { params });
  }
  createContent(payload: Partial<Content>) {
    return this.http.post<Content>(this.apiUrl, payload, {
      params: { lang: this.i18n.language() },
    });
  }
}
