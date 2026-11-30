import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';

export type Theme = 'claro' | 'escuro';

export const THEME_STORAGE_KEY = 'ee.theme';

/**
 * Tema claro/escuro (Requisito 4).
 * - Escolha do usuário: salva no localStorage e reaplicada no próximo acesso.
 * - Sem escolha salva: segue `prefers-color-scheme` do sistema operacional.
 * A troca é feita pela classe .theme-light/.theme-dark no <html>, sem recarregar a página.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly media = this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)');
  private readonly systemDark = signal(this.media?.matches ?? false);
  private readonly chosen = signal<Theme | null>(readStoredTheme());

  /** Tema em uso agora. */
  readonly theme = computed<Theme>(() => this.chosen() ?? (this.systemDark() ? 'escuro' : 'claro'));

  constructor() {
    this.media?.addEventListener?.('change', (event) => this.systemDark.set(event.matches));
    this.apply();
  }

  toggle(): void {
    const next: Theme = this.theme() === 'escuro' ? 'claro' : 'escuro';
    this.chosen.set(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignora
    }
    this.apply();
  }

  private apply(): void {
    const root = this.document.documentElement;
    const choice = this.chosen();
    root.classList.toggle('theme-light', choice === 'claro');
    root.classList.toggle('theme-dark', choice === 'escuro');
  }
}

function readStoredTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return value === 'claro' || value === 'escuro' ? value : null;
  } catch {
    return null;
  }
}
