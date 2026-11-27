import { Component, ElementRef, HostListener, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { AccessibilityService } from '../../core/services/accessibility.service';
import { I18nService } from '../../core/services/i18n.service';

const SEEN_KEY = 'dalla-intro-seen';
const LEAVE_AT_MS = 2400;
const CURTAIN_MS = 1150;

@Component({
  standalone: true,
  selector: 'app-intro-splash',
  template: `
    @if (show()) {
      <div class="intro" [class.leaving]="leaving()" role="dialog" aria-modal="true"
           [attr.aria-label]="t('home.intro.label')" (click)="skip()">
        <div class="panel l" aria-hidden="true"></div>
        <div class="panel r" aria-hidden="true"></div>
        <span class="seam" aria-hidden="true"></span>
        <div class="center" aria-hidden="true">
          <p class="maison">MAISON</p>
          <div class="word">
            @for (letter of letters; track $index) {
              <span [style.--i]="$index">{{ letter }}</span>
            }
          </div>
          <span class="rule"></span>
          <span class="orn">✦</span>
        </div>
        <button class="skip" type="button" (click)="skip(); $event.stopPropagation()">
          {{ t('home.intro.skip') }}
        </button>
      </div>
    }
  `,
  styles: [`
    :host{display:contents}
    .intro{
      position:fixed;inset:0;z-index:9999;display:grid;place-items:center;overflow:hidden;cursor:pointer;
      --ease:cubic-bezier(.77,0,.18,1);--out:cubic-bezier(.16,1,.3,1);
      font-family:var(--font-editorial,"Playfair Display",Georgia,serif)
    }
    .panel{
      position:absolute;top:0;bottom:0;width:50.4%;
      background:radial-gradient(ellipse 120% 80% at 50% 38%,#122038 0%,#070b13 62%,#04060b 100%);
      transition:transform ${CURTAIN_MS}ms var(--ease)
    }
    .panel.l{left:0}
    .panel.r{right:0}
    .intro.leaving .l{transform:translateX(-101%)}
    .intro.leaving .r{transform:translateX(101%)}
    .seam{
      position:absolute;top:0;bottom:0;left:50%;width:1px;transform:scaleY(0);transform-origin:center;
      background:linear-gradient(transparent,#f0d28a 30%,#f0d28a 70%,transparent);
      box-shadow:0 0 22px 2px rgba(240,210,138,.55);
      animation:seam 1.1s .15s var(--ease) forwards
    }
    .intro.leaving .seam{opacity:0;transition:opacity .35s ease}
    .center{
      position:relative;z-index:1;text-align:center;color:#f0d28a;padding:0 5vw;
      transition:opacity .6s ease,transform ${CURTAIN_MS}ms var(--ease)
    }
    .intro.leaving .center{opacity:0;transform:scale(1.16)}
    .maison{
      margin:0 0 clamp(10px,2vw,22px);padding-left:.9em;font-family:var(--font-interface,Inter,Arial,sans-serif);
      font-size:clamp(11px,1.5vw,17px);font-weight:500;letter-spacing:.9em;color:#f4efe6;
      opacity:0;animation:fade 1s .45s ease forwards
    }
    .word{display:flex;justify-content:center;font-weight:500;font-size:clamp(68px,16vw,210px);line-height:1;letter-spacing:.04em}
    .word span{
      display:inline-block;opacity:0;transform:translateY(46%) scale(.92);filter:blur(14px);
      animation:letter 1.05s calc(.55s + var(--i) * .11s) var(--out) forwards,
                glow 2.4s calc(1.4s + var(--i) * .11s) ease-in-out infinite alternate
    }
    .rule{
      display:block;height:1px;width:min(340px,58vw);margin:clamp(18px,3vw,30px) auto 0;
      background:linear-gradient(90deg,transparent,#f0d28a,transparent);
      transform:scaleX(0);animation:rule 1.1s 1.1s var(--out) forwards
    }
    .orn{display:block;margin-top:16px;font-size:18px;opacity:0;animation:fade .8s 1.6s ease forwards}
    .skip{
      position:absolute;right:24px;bottom:22px;z-index:2;padding:10px 14px;border:1px solid rgba(240,210,138,.5);
      background:rgba(4,6,11,.5);color:#f4efe6;font:500 11px var(--font-interface,Inter,Arial,sans-serif);
      letter-spacing:.12em;text-transform:uppercase;cursor:pointer
    }
    .skip:hover,.skip:focus-visible{border-color:#f0d28a;color:#f0d28a}
    .skip:focus-visible{outline:2px solid #f0d28a;outline-offset:3px}
    @keyframes seam{0%{transform:scaleY(0);opacity:0}30%{opacity:1}100%{transform:scaleY(1);opacity:.9}}
    @keyframes fade{to{opacity:1}}
    @keyframes letter{to{opacity:1;transform:none;filter:blur(0)}}
    @keyframes rule{to{transform:scaleX(1)}}
    @keyframes glow{
      from{text-shadow:0 0 0 rgba(240,210,138,0)}
      to{text-shadow:0 0 28px rgba(240,210,138,.55),0 0 2px rgba(240,210,138,.9)}
    }
    @media(prefers-reduced-motion:reduce){
      .panel,.center{transition:none}
      .seam,.maison,.word span,.rule,.orn{animation:none;opacity:1;transform:none;filter:none}
    }
    @media(max-width:560px){.skip{right:16px;bottom:16px}}
  `]
})
export class IntroSplashComponent implements OnInit, OnDestroy {
  private readonly a11y = inject(AccessibilityService);
  private readonly i18n = inject(I18nService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly show = signal(false);
  readonly leaving = signal(false);
  readonly letters = ['D', 'A', 'L', 'L', 'A'];

  private timers: number[] = [];
  private previousOverflow = '';
  private previousFocus: HTMLElement | null = null;
  private scrollLocked = false;

  t = (key: string) => this.i18n.t(key);

  ngOnInit(): void {
    if (typeof window === 'undefined') return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches || this.a11y.s().motion;
    if (reduced) return;

    try {
      if (sessionStorage.getItem(SEEN_KEY) === '1') return;
      sessionStorage.setItem(SEEN_KEY, '1');
    } catch {
      // Si el almacenamiento no está disponible, se muestra la intro en cada carga.
    }

    const root = document.documentElement;
    this.previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.previousOverflow = root.style.overflow;
    root.style.overflow = 'hidden';
    root.classList.add('intro-active');
    this.scrollLocked = true;
    this.show.set(true);
    this.timers.push(window.setTimeout(() => {
      this.host.nativeElement.querySelector<HTMLButtonElement>('.skip')?.focus();
    }, 0));
    this.timers.push(window.setTimeout(() => this.leave(), LEAVE_AT_MS));
  }

  @HostListener('document:keydown.escape')
  skip(): void {
    if (this.show() && !this.leaving()) this.leave();
  }

  @HostListener('document:keydown.tab', ['$event'])
  keepFocus(event: KeyboardEvent): void {
    if (!this.show() || this.leaving()) return;
    event.preventDefault();
    this.host.nativeElement.querySelector<HTMLButtonElement>('.skip')?.focus();
  }

  private leave(): void {
    if (this.leaving()) return;
    this.timers.forEach(id => clearTimeout(id));
    this.timers = [];
    this.leaving.set(true);
    document.documentElement.classList.remove('intro-active');
    this.timers.push(window.setTimeout(() => this.finish(), CURTAIN_MS + 100));
  }

  private finish(): void {
    this.show.set(false);
    this.unlockScroll();
    if (this.previousFocus?.isConnected) this.previousFocus.focus();
  }

  private unlockScroll(): void {
    if (!this.scrollLocked) return;
    const root = document.documentElement;
    root.classList.remove('intro-active');
    root.style.overflow = this.previousOverflow;
    this.scrollLocked = false;
  }

  ngOnDestroy(): void {
    this.timers.forEach(id => clearTimeout(id));
    this.unlockScroll();
  }
}
