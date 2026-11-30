import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { MatIconRegistry } from '@angular/material/icon';
import { TitleStrategy, provideRouter, withComponentInputBinding } from '@angular/router';

import { routes } from './app.routes';
import { AuthService } from './core/auth/auth.service';
import { authInterceptor } from './core/http/auth.interceptor';
import { errorInterceptor } from './core/http/error.interceptor';
import { providePtBr } from './core/i18n/provide-pt-br';
import { ThemeService } from './core/theme/theme.service';
import { PageTitleStrategy } from './core/title/page-title.strategy';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // withComponentInputBinding: o :id da rota chega no input `id` do componente.
    provideRouter(routes, withComponentInputBinding()),
    // authInterceptor roda primeiro (coloca o token); errorInterceptor converte as falhas.
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    providePtBr(),
    { provide: TitleStrategy, useExisting: PageTitleStrategy },
    // Ao abrir o painel: configura os ícones, aplica o tema salvo e restaura a sessão.
    provideAppInitializer(() => {
      // <mat-icon> passa a usar a fonte Material Symbols Outlined.
      inject(MatIconRegistry).setDefaultFontSetClass('material-symbols-outlined');
      inject(ThemeService);
      inject(AuthService).restore();
    }),
  ],
};
