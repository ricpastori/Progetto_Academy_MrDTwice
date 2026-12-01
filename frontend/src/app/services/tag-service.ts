import { Injectable } from '@angular/core';
import { localizedCollection } from './localized-collection';

export interface Tag {
  id: string;
  name: string;
}

@Injectable({ providedIn: 'root' })
export class TagService {
  private readonly collection = localizedCollection<Tag>(
    'http://localhost:8080/api/tag',
    'Errore nel recupero delle categorie',
  );
  readonly tags = this.collection.items;
  readonly loading = this.collection.loading;
  readonly error = this.collection.error;

  getTags() {
    this.collection.load();
  }
}
