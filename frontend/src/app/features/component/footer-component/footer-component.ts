import { LanguageService } from '../../../services/language-service';
import { inject, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-footer-component',
  imports: [RouterLink],
  templateUrl: './footer-component.html',
  styleUrl: './footer-component.css',
})
export class FooterComponent {
  protected readonly i18n = inject(LanguageService);
  currentYear = new Date().getFullYear();
}
