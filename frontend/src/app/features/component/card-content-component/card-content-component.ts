import { LanguageService } from '../../../services/language-service';
import { DOCUMENT, NgClass } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CardModule } from 'primeng/card';
import { TooltipModule } from 'primeng/tooltip';

import { ContentService, Content } from '../../../services/content-service';
import { SubTag } from '../../../services/sub-tag-service';

@Component({
  selector: 'app-card-content-component',
  imports: [CardModule, TooltipModule, NgClass, RouterLink],
  templateUrl: './card-content-component.html',
  styleUrl: './card-content-component.css',
})
export class CardContentComponent implements OnInit {
  protected readonly i18n = inject(LanguageService);
  private contentService = inject(ContentService);
  private readonly document = inject(DOCUMENT);

  content = input.required<Content>();

  subTag = input.required<SubTag>();

  // nuovi input per breadcrumb
  regionId = input<string | null>(null);

  tagId = input<string | null>(null);

  likes = signal(0);

  dislikes = signal(0);

  likeAnimation = signal(false);

  dislikeAnimation = signal(false);

  reactionAnnouncement = signal('');
  reactionCount = signal(0);

  readonly descriptionPreview = computed(() => this.toPlainText(this.content().description));

  ngOnInit(): void {
    this.likes.set(this.content().likes ?? 0);

    this.dislikes.set(this.content().dislikes ?? 0);
  }

  addLike(): void {
    this.reactionAnnouncement.set('');

    this.likeAnimation.set(true);

    setTimeout(() => {
      this.likeAnimation.set(false);
    }, 300);

    this.contentService.addLike(this.content().id).subscribe({
      next: (updated) => {
        this.likes.set(updated.likes);
        this.reactionCount.set(updated.likes);

        this.reactionAnnouncement.set('Mi piace aggiunto a {place}. Totale mi piace: {count}.');
      },

      error: () => {
        this.reactionAnnouncement.set('Non è stato possibile aggiungere il mi piace a {place}.');
      },
    });
  }

  addDislike(): void {
    this.reactionAnnouncement.set('');

    this.dislikeAnimation.set(true);

    setTimeout(() => {
      this.dislikeAnimation.set(false);
    }, 300);

    this.contentService.addDislike(this.content().id).subscribe({
      next: (updated) => {
        this.dislikes.set(updated.dislikes);
        this.reactionCount.set(updated.dislikes);

        this.reactionAnnouncement.set(
          'Non mi piace aggiunto a {place}. Totale non mi piace: {count}.',
        );
      },

      error: () => {
        this.reactionAnnouncement.set(
          'Non è stato possibile aggiungere il non mi piace a {place}.',
        );
      },
    });
  }

  imageUrl(): string | null {
    const imageUrl = this.content().image_url?.trim();

    return imageUrl || null;
  }

  categoryIcon(): string {
    switch (String(this.subTag().tag_id)) {
      case '1':
        return 'ph-palette';

      case '2':
        return 'ph-fork-knife';

      case '3':
        return 'ph-leaf';

      case '4':
        return 'ph-bank';

      default:
        return 'ph-image';
    }
  }

  formatDate(date: string): string {
    if (!date) return '';

    const parsed = new Date(date.replace(' ', 'T'));

    if (Number.isNaN(parsed.getTime())) return '';

    return parsed.toLocaleDateString(this.i18n.locale(), {
      day: '2-digit',

      month: '2-digit',

      year: 'numeric',
    });
  }

  private toPlainText(value: string): string {
    const withoutMarkup = value
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<\/p\s*>/gi, ' ')
      .replace(/<\/li\s*>/gi, ' ')
      .replace(/<[^>]+>/g, '');
    const decoder = this.document.createElement('textarea');

    decoder.innerHTML = withoutMarkup;

    return decoder.value.replace(/\s+/g, ' ').trim();
  }
}
