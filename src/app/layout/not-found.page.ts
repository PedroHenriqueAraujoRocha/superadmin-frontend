import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';

import { EmptyStateComponent } from '../shared/ui/empty-state.component';
import { PageHeaderComponent } from '../shared/ui/page-header.component';

/** Rota inexistente (Requisito 3.8). */
@Component({
  selector: 'app-not-found-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeaderComponent, EmptyStateComponent, MatButtonModule, RouterLink],
  template: `
    <div class="page">
      <app-page-header heading="Página não encontrada" />
      <app-empty-state icon="explore_off" heading="Não encontramos esta página" message="O endereço pode estar errado ou a página foi removida.">
        <a mat-flat-button routerLink="/dashboard">Ir para o Dashboard</a>
      </app-empty-state>
    </div>
  `,
})
export class NotFoundPage {}
