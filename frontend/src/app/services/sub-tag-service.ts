import { Injectable } from '@angular/core';
import { localizedCollection } from './localized-collection';

export interface SubTag {
  id: string;
  tag_id: string;
  name: string;
}

@Injectable({ providedIn: 'root' })
export class SubTagService {
  private readonly collection = localizedCollection<SubTag>(
    'http://localhost:8080/api/sub-tag',
    'Errore nel recupero delle categorie',
  );
  readonly subTags = this.collection.items;
  readonly loading = this.collection.loading;
  readonly error = this.collection.error;

  getSubTags() {
    this.collection.load();
  }
}
