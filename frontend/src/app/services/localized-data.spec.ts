import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { By } from '@angular/platform-browser';
import { NgModel } from '@angular/forms';
import { LanguageService, LANGUAGE_STORAGE_KEY } from './language-service';
import { RegionService } from './region-service';
import { TagService } from './tag-service';
import { SubTagService } from './sub-tag-service';
import { Content, ContentService } from './content-service';
import { HomePage } from '../features/page/home-page/home-page';
import { RegionTagPage } from '../features/page/region-tag-page/region-tag-page';

const italian: Content = {
  id: 'real-073',
  region_id: '7',
  tag_id: '1',
  sub_tag_id: '3',
  city_key: 'Roma',
  city: 'Roma',
  place: 'Colosseo',
  description: '<p>Una passeggiata.</p>',
  image_url: '',
  likes: 0,
  dislikes: 0,
  created_at: '2026-11-30T12:00:00Z',
};
const english: Content = {
  ...italian,
  city: 'Rome',
  place: 'Colosseum',
  description: '<p>A walk.</p>',
};

describe('Localized API data', () => {
  let http: HttpTestingController;
  let language: LanguageService;

  beforeEach(() => {
    localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    TestBed.configureTestingModule({
      imports: [HomePage, RegionTagPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: '', children: [] }]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    language = TestBed.inject(LanguageService);
  });

  afterEach(() => {
    http.verify({ ignoreCancelled: true });
    localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    document.documentElement.lang = 'it';
  });

  it('reloads loaded reference collections and cancels responses from an obsolete language', () => {
    const regions = TestBed.inject(RegionService);
    const tags = TestBed.inject(TagService);
    const subTags = TestBed.inject(SubTagService);
    regions.getRegions();
    tags.getTags();
    subTags.getSubTags();
    TestBed.tick();
    const old = http.match((request) => request.params.get('lang') === 'it');
    expect(old).toHaveLength(3);
    language.setLanguage('en');
    TestBed.tick();
    expect(old.every((request) => request.cancelled)).toBe(true);
    http
      .expectOne(
        (request) => request.url.endsWith('/region') && request.params.get('lang') === 'en',
      )
      .flush([
        {
          id: '9',
          name: 'Lombardy',
          canonical_name: 'Lombardia',
          image: '/images/origin/regions/lombardia.jpg',
          description: 'Cities and lakes.',
        },
      ]);
    http
      .expectOne((request) => request.url.endsWith('/tag') && request.params.get('lang') === 'en')
      .flush([{ id: '1', name: 'Culture' }]);
    http
      .expectOne(
        (request) => request.url.endsWith('/sub-tag') && request.params.get('lang') === 'en',
      )
      .flush([{ id: '3', tag_id: '1', name: 'Archaeological sites' }]);
    expect(regions.regions()[0].name).toBe('Lombardy');
    expect(tags.tags()[0].name).toBe('Culture');
    expect(subTags.subTags()[0].name).toBe('Archaeological sites');
    regions.getRegions();
    tags.getTags();
    subTags.getSubTags();
    http.expectNone(() => true);
  });

  it('updates subscribed place data in both directions while preserving identifiers', () => {
    const values: (Content | null)[] = [];
    const subscription = TestBed.inject(ContentService)
      .getContentById(italian.id)
      .subscribe((value) => values.push(value));
    TestBed.tick();
    http.expectOne((request) => request.params.get('lang') === 'it').flush(italian);
    language.setLanguage('en');
    TestBed.tick();
    http.expectOne((request) => request.params.get('lang') === 'en').flush(english);
    language.setLanguage('it');
    TestBed.tick();
    http.expectOne((request) => request.params.get('lang') === 'it').flush(italian);
    expect(values.map((value) => value?.place)).toEqual(['Colosseo', 'Colosseum', 'Colosseo']);
    expect(values.every((value) => value?.id === italian.id && value.city_key === 'Roma')).toBe(
      true,
    );
    subscription.unsubscribe();
  });

  it('recovers after a failed request and keeps only the last requested locale', () => {
    const values: Content[][] = [];
    const subscription = TestBed.inject(ContentService)
      .getContent()
      .subscribe((value) => values.push(value));
    TestBed.tick();
    http
      .expectOne((request) => request.params.get('lang') === 'it')
      .flush({}, { status: 500, statusText: 'Error' });
    language.setLanguage('en');
    TestBed.tick();
    const obsolete = http.expectOne((request) => request.params.get('lang') === 'en');
    language.setLanguage('it');
    TestBed.tick();
    expect(obsolete.cancelled).toBe(true);
    http.expectOne((request) => request.params.get('lang') === 'it').flush([italian]);
    expect(values).toEqual([[], [italian]]);
    subscription.unsubscribe();
  });

  it('updates home cards and descriptions when the header language service changes', async () => {
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    TestBed.tick();
    function flushRequests(locale: 'it' | 'en') {
      for (const request of http.match(() => true)) {
        const path = request.request.url;
        if (path.endsWith('/contents-count')) request.flush([{ id: '7', count: 12 }]);
        else if (path.endsWith('/region'))
          request.flush([
            {
              id: '7',
              name: 'Lazio',
              canonical_name: 'Lazio',
              description: locale === 'it' ? 'Storia e giardini.' : 'History and gardens.',
              image: '/images/origin/regions/lazio.jpg',
            },
          ]);
        else if (path.endsWith('/sub-tag'))
          request.flush([
            {
              id: '3',
              tag_id: '1',
              name: locale === 'it' ? 'Siti archeologici' : 'Archaeological sites',
            },
          ]);
        else if (path.endsWith('/tag'))
          request.flush([{ id: '1', name: locale === 'it' ? 'Cultura' : 'Culture' }]);
        else request.flush([locale === 'it' ? italian : english]);
      }
    }
    flushRequests('it');
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Colosseo');
    language.setLanguage('en');
    TestBed.tick();
    flushRequests('en');
    await fixture.whenStable();
    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('Colosseum');
    expect(text).toContain('A walk.');
    expect(text).not.toContain('Una passeggiata.');
    fixture.destroy();
  });

  it('keeps the selected city filter while loading its translated label and results', async () => {
    await TestBed.inject(Router).navigateByUrl('/?regionId=7&tagId=1');
    const fixture = TestBed.createComponent(RegionTagPage);
    fixture.detectChanges();
    TestBed.tick();
    function flushRequests(locale: 'it' | 'en') {
      for (const request of http.match(() => true)) {
        const path = request.request.url;
        if (path.endsWith('/region'))
          request.flush([{ id: '7', name: 'Lazio', image: '', description: '' }]);
        else if (path.endsWith('/sub-tag'))
          request.flush([
            {
              id: '3',
              tag_id: '1',
              name: locale === 'it' ? 'Siti archeologici' : 'Archaeological sites',
            },
          ]);
        else if (path.endsWith('/tag'))
          request.flush([{ id: '1', name: locale === 'it' ? 'Cultura' : 'Culture' }]);
        else
          request.flush([
            locale === 'it' ? italian : english,
            {
              ...italian,
              id: 'second-place',
              city_key: 'Tivoli',
              city: 'Tivoli',
              place: 'Villa Adriana',
            },
          ]);
      }
    }
    flushRequests('it');
    await fixture.whenStable();
    const city = fixture.debugElement.query(By.css('p-select')).injector.get(NgModel);
    city.control.setValue('Roma');
    fixture.changeDetectorRef.markForCheck();
    await fixture.whenStable();
    expect(
      (fixture.nativeElement as HTMLElement).querySelectorAll('app-card-content-component'),
    ).toHaveLength(1);
    language.setLanguage('en');
    TestBed.tick();
    flushRequests('en');
    await fixture.whenStable();
    expect(city.control.value).toBe('Roma');
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('p-select')?.textContent).toContain('Rome');
    expect(element.querySelectorAll('app-card-content-component')).toHaveLength(1);
    expect(element.querySelector('app-card-content-component')?.textContent).toContain('Colosseum');
    fixture.destroy();
  });
});
