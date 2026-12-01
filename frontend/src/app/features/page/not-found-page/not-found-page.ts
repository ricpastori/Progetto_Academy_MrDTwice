import { LanguageService } from '../../../services/language-service';
import { inject, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DividerModule } from 'primeng/divider';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, ButtonModule, DividerModule],
  templateUrl: './not-found-page.html',
  styleUrl: './not-found-page.css',
})
export class NotFoundPage {
  protected readonly i18n = inject(LanguageService);
}
