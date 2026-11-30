import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { AuthService } from '../core/auth/auth.service';
import { SessionStore } from '../core/auth/session.store';
import { ThemeService } from '../core/theme/theme.service';
import { PageTitleStrategy } from '../core/title/page-title.strategy';
import { injectIsMobile } from '../shared/util/breakpoints';

interface NavItem {
  label: string;
  icon: string;
  path: string;
}

export const SIDEBAR_STORAGE_KEY = 'ee.sidebar.collapsed';

/**
 * Shell: Sidebar + Topbar + área de conteúdo (Requisito 3).
 * - Tela larga (>= 960 px): Sidebar fixa, que pode ser recolhida (só ícones com tooltip).
 * - Celular (< 960 px): Sidebar vira uma gaveta (drawer) aberta pelo botão de menu.
 */
@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatTooltipModule,
  ],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
})
export class ShellComponent {
  private readonly auth = inject(AuthService);
  protected readonly username = inject(SessionStore).username;
  protected readonly theme = inject(ThemeService);
  protected readonly pageTitle = inject(PageTitleStrategy).pageTitle;
  protected readonly isMobile = injectIsMobile();

  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  protected readonly navItems: NavItem[] = [
    { label: 'Dashboard', icon: 'dashboard', path: '/dashboard' },
    { label: 'Clientes', icon: 'storefront', path: '/clientes' },
    { label: 'Produtos/Planos', icon: 'sell', path: '/produtos' },
    { label: 'Categorias', icon: 'category', path: '/categorias' },
    { label: 'Usuários', icon: 'group', path: '/usuarios' },
  ];

  /** Preferência de Sidebar recolhida, salva no navegador (Requisito 3.4). */
  protected readonly collapsed = signal(readCollapsed());
  /** Gaveta do celular: começa fechada (Requisito 3.5). */
  protected readonly drawerOpen = signal(false);

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(this.collapsed()));
      } catch {
        // ignora
      }
    });
    // Ao sair do modo celular, fecha a gaveta.
    effect(() => {
      if (!this.isMobile()) this.drawerOpen.set(false);
    });
  }

  protected toggleNav(): void {
    if (this.isMobile()) this.drawerOpen.update((open) => !open);
    else this.collapsed.update((value) => !value);
  }

  /** Fecha a gaveta depois de escolher um item no celular (Requisito 3.6). */
  protected onNavigate(): void {
    if (this.isMobile()) this.drawerOpen.set(false);
  }

  /** Link "Pular para o conteúdo" (Requisito 16.6). */
  protected skipToContent(event: Event): void {
    event.preventDefault();
    const main = this.main().nativeElement;
    const heading = main.querySelector<HTMLElement>('h1');
    (heading ?? main).focus();
  }

  protected logout(): void {
    this.auth.logout();
  }
}

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}
