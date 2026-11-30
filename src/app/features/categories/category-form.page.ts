import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';

import { CategoryInput, Status } from '../../api/models';
import { ProductApi } from '../../api/product.api';
import { asNormalizedError } from '../../core/errors/normalized-error';
import { NotificationService } from '../../core/notifications/notification.service';
import { errorMessage, setServerError, validateAndFocus } from '../../shared/forms/form-utils';
import { HasUnsavedChanges } from '../../shared/forms/unsaved-changes.guard';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { SkeletonRowsComponent } from '../../shared/ui/skeleton-rows.component';
import { notBlankValidator } from '../../shared/validators/validators';

export const DUPLICATE_CATEGORY = 'Já existe uma categoria com este nome';

/** Cadastro e edição de Categoria (Requisito 9). */
@Component({
  selector: 'app-category-form-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    PageHeaderComponent,
    SkeletonRowsComponent,
  ],
  template: `
    <div class="page">
      <app-page-header [heading]="isEdit ? 'Editar categoria' : 'Nova categoria'" />

      @if (loading()) {
        <app-skeleton-rows [rows]="3" [columns]="1" />
      } @else if (loadError()) {
        <div class="inline-alert" role="alert">
          <mat-icon aria-hidden="true">error</mat-icon>
          <p>{{ loadError() }}</p>
          <a routerLink="/categorias">Voltar para a lista de categorias</a>
        </div>
      } @else {
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div class="form-grid">
            <mat-form-field [class.full]="!isEdit">
              <mat-label>Nome</mat-label>
              <input matInput formControlName="nome" required />
              <mat-error>{{ errorMessage(form.controls.nome.errors, { required: 'Informe o nome' }) }}</mat-error>
            </mat-form-field>

            @if (isEdit) {
              <mat-form-field>
                <mat-label>Status</mat-label>
                <mat-select formControlName="status">
                  <mat-option value="ATIVO">Ativo</mat-option>
                  <mat-option value="INATIVO">Inativo</mat-option>
                </mat-select>
                <mat-hint>Escolha "Ativo" para reativar a categoria.</mat-hint>
              </mat-form-field>
            }

            <mat-form-field class="full">
              <mat-label>Descrição</mat-label>
              <textarea matInput formControlName="descricao" rows="3"></textarea>
            </mat-form-field>
          </div>

          <div class="form-actions">
            <a mat-button routerLink="/categorias">Cancelar</a>
            <button mat-flat-button type="submit" [disabled]="saving()">{{ saving() ? 'Salvando…' : 'Salvar' }}</button>
          </div>
        </form>
      }
    </div>
  `,
})
export class CategoryFormPage implements OnInit, HasUnsavedChanges {
  readonly id = input<string>();

  private readonly api = inject(ProductApi);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly form = inject(NonNullableFormBuilder).group({
    nome: ['', [Validators.required, notBlankValidator]],
    descricao: [''],
    status: ['ATIVO' as Status],
  });

  protected readonly loading = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly errorMessage = errorMessage;
  private saved = false;

  protected get isEdit(): boolean {
    return !!this.id();
  }

  ngOnInit(): void {
    const id = Number(this.id());
    if (!this.id()) return;
    this.loading.set(true);
    this.api
      .getCategory(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (c) => {
          this.form.reset({ nome: c.nome, descricao: c.descricao ?? '', status: c.status ?? 'ATIVO' });
          this.loading.set(false);
        },
        error: (error: unknown) => {
          const e = asNormalizedError(error);
          this.loadError.set(e.status === 404 || e.status === 400 ? 'Categoria não encontrada' : e.message);
          this.loading.set(false);
        },
      });
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty && !this.saved;
  }

  protected submit(): void {
    if (this.saving()) return;
    if (!validateAndFocus(this.form, this.host)) return;

    const value = this.form.getRawValue();
    const body: CategoryInput = { nome: value.nome.trim(), descricao: value.descricao.trim() || null };
    if (this.isEdit) body.status = value.status;

    const request$ = this.isEdit ? this.api.updateCategory(Number(this.id()), body) : this.api.createCategory(body);
    this.saving.set(true);
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        this.saved = true;
        this.notifications.success(this.isEdit ? 'Categoria atualizada com sucesso' : 'Categoria cadastrada com sucesso');
        void this.router.navigate(['/categorias']);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        const e = asNormalizedError(error);
        if (e.status === 409) {
          setServerError(this.form.controls.nome, DUPLICATE_CATEGORY);
          validateAndFocus(this.form, this.host);
        } else {
          this.notifications.error(e.message);
        }
      },
    });
  }
}
