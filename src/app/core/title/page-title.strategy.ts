import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

export const APP_NAME = 'Easy Eats Admin';

/**
 * Ao terminar cada navegação (Requisito 16.7):
 * - atualiza o título da aba do navegador ("Clientes | Easy Eats Admin");
 * - publica o título para a Topbar;
 * - move o foco para o <h1> da página, para leitores de tela anunciarem a nova página.
 */
@Injectable({ providedIn: 'root' })
export class PageTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly document = inject(DOCUMENT);

  /** Título da página atual, lido pela Topbar. */
  readonly pageTitle = signal('');

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const pageTitle = this.buildTitle(snapshot) ?? '';
    this.pageTitle.set(pageTitle);
    this.title.setTitle(pageTitle ? `${pageTitle} | ${APP_NAME}` : APP_NAME);

    // Espera a nova página ser desenhada antes de focar o título.
    setTimeout(() => {
      const heading = this.document.querySelector<HTMLElement>('main h1, h1');
      if (heading) {
        if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: false });
      }
    });
  }
}
