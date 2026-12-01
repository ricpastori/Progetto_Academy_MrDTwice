import { NgTemplateOutlet } from '@angular/common';
import { LanguageService } from '../../../services/language-service';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { SelectButtonModule } from 'primeng/selectbutton';
import { ButtonModule } from 'primeng/button';
import { DialogService, DynamicDialogRef } from 'primeng/dynamicdialog';
import { TooltipModule } from 'primeng/tooltip';
import { filter } from 'rxjs';
import { AddPlaceFormComponent } from '../add-place-form/add-place-form';

@Component({
  selector: 'app-add-place-dialog-close-icon',
  imports: [TooltipModule],
  template: `
    <i
      class="p-button-icon ph ph-x"
      [pTooltip]="i18n.t('Chiudi')"
      tooltipPosition="left"
      aria-hidden="true"
    ></i>
  `,
})
class AddPlaceDialogCloseIcon {
  protected readonly i18n = inject(LanguageService);
}

@Component({
  selector: 'app-navbar-component',
  imports: [
    RouterLink,
    ButtonModule,
    TooltipModule,
    FormsModule,
    SelectButtonModule,
    NgTemplateOutlet,
  ],
  providers: [DialogService],
  templateUrl: './navbar-component.html',
  styleUrl: './navbar-component.css',
})
export class NavbarComponent {
  protected readonly i18n = inject(LanguageService);
  private dialogService = inject(DialogService);
  private router = inject(Router);
  private ref: DynamicDialogRef | null | undefined = undefined;

  protected readonly navigationItems = [
    { label: 'Home', route: '/', icon: 'ph ph-house' },
    { label: 'Regioni', route: '/regioni', icon: 'ph ph-map-pin' },
    { label: 'Chi siamo', route: '/chi-siamo', icon: 'ph ph-info' },
  ] as const;

  protected readonly activeRoute = signal(this.getActiveRoute(this.router.url));

  protected readonly languageOptions = [
    { label: 'IT', value: 'it', flag: '/images/origin/flags/it.svg' },
    { label: 'EN', value: 'en', flag: '/images/origin/flags/en.svg' },
  ];

  menuOpen = false;

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) => {
        this.activeRoute.set(this.getActiveRoute(event.urlAfterRedirects));
        this.menuOpen = false;
      });
  }

  toggleMenu(): void {
    this.menuOpen = !this.menuOpen;
  }

  apriModaleNuovoLuogo(): void {
    this.ref = this.dialogService.open(AddPlaceFormComponent, {
      header: this.i18n.t('Aggiungi un Luogo'),
      width: '45rem',
      modal: true,
      closable: true,
      closeOnEscape: true,
      dismissableMask: false,
      draggable: false,
      resizable: false,
      autoZIndex: true,
      baseZIndex: 2000,
      maskStyleClass: 'add-place-dialog-mask',
      closeAriaLabel: this.i18n.t('Chiudi'),
      templates: { closeicon: AddPlaceDialogCloseIcon },
      contentStyle: { overflow: 'auto' },
      breakpoints: {
        '1199px': '75vw',
        '575px': '90vw',
      },
    });

    if (this.ref) {
      this.ref.onClose.subscribe((nuovoLuogo) => {
        if (nuovoLuogo) {
          console.log('Il luogo è stato salvato con successo:', nuovoLuogo);
        }
      });
    }
  }

  private getActiveRoute(url: string): string {
    const path = url.split(/[?#]/, 1)[0];

    if (path === '/') return '/';
    if (path.startsWith('/regioni')) return '/regioni';
    if (path.startsWith('/chi-siamo')) return '/chi-siamo';

    return '';
  }
}
