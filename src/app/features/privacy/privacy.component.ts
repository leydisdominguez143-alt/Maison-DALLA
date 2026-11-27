import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../core/services/i18n.service';

const SECTIONS = [
  { title: 'privacy.controller.title', body: 'privacy.controller.body' },
  { title: 'privacy.data.title', body: 'privacy.data.body' },
  { title: 'privacy.purposes.title', body: 'privacy.purposes.body' },
  { title: 'privacy.payments.title', body: 'privacy.payments.body' },
  { title: 'privacy.storage.title', body: 'privacy.storage.body' },
  { title: 'privacy.providers.title', body: 'privacy.providers.body' },
  { title: 'privacy.rights.title', body: 'privacy.rights.body' },
  { title: 'privacy.minors.title', body: 'privacy.minors.body' },
  { title: 'privacy.changes.title', body: 'privacy.changes.body' }
] as const;

@Component({
  standalone: true,
  selector: 'app-privacy',
  imports: [RouterLink],
  template: `
    <section class="privacy-page">
      <header class="privacy-hero">
        <div class="container">
          <span class="eyebrow">{{ t('privacy.eyebrow') }}</span>
          <h1>{{ t('privacy.title') }}</h1>
          <p>{{ t('privacy.intro') }}</p>
        </div>
      </header>

      <main class="container policy-content">
        <aside class="draft-note" role="note">
          <strong>{{ t('privacy.draft.title') }}</strong>
          <p>{{ t('privacy.draft.body') }}</p>
        </aside>
        <p class="version">{{ t('privacy.version') }}</p>

        @for (section of sections; track section.title) {
          <section class="policy-section">
            <h2>{{ t(section.title) }}</h2>
            <p>{{ t(section.body) }}</p>
          </section>
        }

        <aside class="contact-note">
          <h2>{{ t('privacy.contact.title') }}</h2>
          <p>{{ t('privacy.contact.body') }}</p>
          <a class="contact-link" routerLink="/contacto">{{ t('privacy.contact.link') }} ↗</a>
        </aside>
        <a class="back-link" routerLink="/contacto">← {{ t('privacy.back') }}</a>
      </main>
    </section>
  `,
  styles: [`
    .privacy-page{min-height:75vh;background:var(--bg,#05080d);color:var(--text,#f4efe6)}
    .privacy-hero{padding:76px 24px 64px;border-bottom:1px solid var(--line,rgba(217,184,106,.28));background:radial-gradient(ellipse at 82% 55%,var(--glow,#172131),transparent 42%),linear-gradient(115deg,var(--bg-2,#080c14),var(--bg,#05080d))}
    .privacy-hero .container{max-width:920px;margin:auto}
    .eyebrow{color:var(--gold,#d9b86a);font-size:11px;letter-spacing:.16em;text-transform:uppercase}
    h1{margin:18px 0;font:500 clamp(42px,7vw,76px)/1.05 var(--font-editorial);letter-spacing:-.04em}
    .privacy-hero p{max-width:650px;margin:0;color:var(--text-2,#d6cfc3);font-size:15px;line-height:1.8}
    .policy-content{max-width:920px;padding-block:38px 80px}
    .draft-note{padding:20px 22px;border:1px solid var(--gold,#d9b86a);background:var(--surface,#0a1019)}
    .draft-note strong{color:var(--gold,#d9b86a);font:500 19px var(--font-editorial)}
    .draft-note p,.policy-section p,.contact-note p{margin:8px 0 0;color:var(--muted,#a9a194);font-size:14px;line-height:1.85}
    .version{margin:18px 0 0;color:var(--muted,#a9a194);font-size:12px}
    .policy-section{padding:26px 0;border-bottom:1px solid var(--line,rgba(217,184,106,.2))}
    .policy-section h2,.contact-note h2{margin:0;font:500 26px var(--font-editorial)}
    .contact-note{margin-top:30px;padding:24px;border:1px solid var(--line,rgba(217,184,106,.28));background:var(--surface,#0a1019)}
    .contact-link,.back-link{display:inline-block;margin-top:18px;color:var(--gold,#d9b86a);font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase}
    .back-link{margin-top:28px}
    .contact-link:hover,.back-link:hover{text-decoration:underline;text-underline-offset:4px}
    @media(max-width:600px){.privacy-hero{padding:56px 20px 44px}.policy-content{padding:28px 20px 60px}.policy-section{padding:22px 0}.policy-section h2,.contact-note h2{font-size:23px}.draft-note,.contact-note{padding:18px}}
  `]
})
export class PrivacyComponent {
  private readonly i18n = inject(I18nService);
  readonly sections = SECTIONS;

  t = (key: string) => this.i18n.t(key);
}
