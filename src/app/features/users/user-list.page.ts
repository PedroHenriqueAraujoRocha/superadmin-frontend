import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';

import { UserModel } from '../../api/models';
import { UserApi } from '../../api/user.api';
import { asNormalizedError } from '../../core/errors/normalized-error';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { SkeletonRowsComponent } from '../../shared/ui/skeleton-rows.component';
import { LoadState, errorOf, failed, loading, ready, valueOf } from '../../shared/util/load-state';
import { matchesText, paginate } from '../../shared/util/local-list';
import { DEFAULT_PAGE_SIZE, PAGE_SIZES } from '../../shared/util/paging';

export const USERS_LIMITATION_NOTICE = 'Edição e exclusão de usuários ainda não estão disponíveis no serviço de usuários';

/** Listagem de usuários do painel (Requisito 12). */
@Component({
  selector: 'app-user-list-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    PageHeaderComponent,
    EmptyStateComponent,
    SkeletonRowsComponent,
  ],
  template: `
    <div class="page">
      <app-page-header heading="Usuários" subtitle="Pessoas da equipe Easy Eats com acesso ao painel">
        <a mat-flat-button routerLink="/usuarios/novo">
          <mat-icon aria-hidden="true">person_add</mat-icon>
          Novo usuário
        </a>
      </app-page-header>

      <div class="inline-alert info" role="note">
        <mat-icon aria-hidden="true">info</mat-icon>
        <p>{{ notice }}.</p>
      </div>

      <div class="filters" role="search" aria-label="Filtrar usuários">
        <mat-form-field>
          <mat-label>Buscar por usuário</mat-label>
          <input matInput [ngModel]="search()" (ngModelChange)="setSearch($event)" />
          <mat-icon matSuffix aria-hidden="true">search</mat-icon>
        </mat-form-field>
      </div>

      @if (state().status === 'loading') {
        <app-skeleton-rows [rows]="5" [columns]="1" />
      } @else if (error(); as err) {
        <div class="inline-alert" role="alert">
          <mat-icon aria-hidden="true">error</mat-icon>
          <p>{{ err.message }}</p>
          <button mat-button type="button" (click)="load()">Tentar novamente</button>
        </div>
      } @else if (filtered().length === 0) {
        @if (search().trim()) {
          <app-empty-state icon="search_off" heading="Nenhum usuário corresponde à busca">
            <button mat-stroked-button type="button" (click)="setSearch('')">Limpar filtros</button>
          </app-empty-state>
        } @else {
          <app-empty-state icon="group" heading="Nenhum usuário cadastrado">
            <a mat-flat-button routerLink="/usuarios/novo">Cadastrar usuário</a>
          </app-empty-state>
        }
      } @else {
        <div class="table-wrapper">
          <table mat-table [dataSource]="page().items" aria-label="Usuários">
            <ng-container matColumnDef="username">
              <th mat-header-cell *matHeaderCellDef scope="col">Usuário</th>
              <td mat-cell *matCellDef="let u">{{ u.username }}</td>
            </ng-container>
            <tr mat-header-row *matHeaderRowDef="columns"></tr>
            <tr mat-row *matRowDef="let row; columns: columns"></tr>
          </table>
        </div>
        <mat-paginator
          [length]="filtered().length"
          [pageIndex]="page().pageIndex"
          [pageSize]="pageSize()"
          [pageSizeOptions]="pageSizes"
          [showFirstLastButtons]="true"
          (page)="onPage($event)"
          aria-label="Paginação de usuários"
        />
      }
    </div>
  `,
})
export class UserListPage {
  private readonly api = inject(UserApi);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly notice = USERS_LIMITATION_NOTICE;
  protected readonly columns = ['username'];
  protected readonly pageSizes = PAGE_SIZES;

  protected readonly state = signal<LoadState<UserModel[]>>(loading());
  protected readonly error = computed(() => errorOf(this.state()));
  protected readonly search = signal('');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal<number>(DEFAULT_PAGE_SIZE);

  protected readonly filtered = computed(() =>
    (valueOf(this.state()) ?? [])
      .filter((u) => matchesText(u.username, this.search()))
      .sort((a, b) => a.username.localeCompare(b.username, 'pt-BR')),
  );
  protected readonly page = computed(() => paginate(this.filtered(), this.pageIndex(), this.pageSize()));

  constructor() {
    this.load();
  }

  protected load(): void {
    this.state.set(loading());
    this.api
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (users) => this.state.set(ready(users)),
        error: (error: unknown) => this.state.set(failed(asNormalizedError(error))),
      });
  }

  protected setSearch(value: string): void {
    this.search.set(value);
    this.pageIndex.set(0);
  }

  protected onPage(event: PageEvent): void {
    this.pageIndex.set(event.pageSize !== this.pageSize() ? 0 : event.pageIndex);
    this.pageSize.set(event.pageSize);
  }
}
