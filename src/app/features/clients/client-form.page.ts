import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';

import { ClientApi } from '../../api/client.api';
import { ClientResponse } from '../../api/models';
import { asNormalizedError } from '../../core/errors/normalized-error';
import { NotificationService } from '../../core/notifications/notification.service';
import { CnpjMaskDirective } from '../../shared/forms/cnpj-mask.directive';
import { applyServerErrors, errorMessage, setServerError, validateAndFocus } from '../../shared/forms/form-utils';
import { HasUnsavedChanges } from '../../shared/forms/unsaved-changes.guard';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { SkeletonRowsComponent } from '../../shared/ui/skeleton-rows.component';
import { maskCnpj } from '../../shared/util/cnpj';
import { cnpjValidator, notBlankValidator, phoneValidator } from '../../shared/validators/validators';

export const DUPLICATE_CNPJ = 'Já existe um cliente com este CNPJ';

/**
 * Cadastro e edição de Cliente (Requisito 7).
 * - Rota /clientes/novo: cadastro (POST, com CNPJ).
 * - Rota /clientes/:id/editar: edição (PUT, sem CNPJ; o CNPJ aparece só para leitura).
 */
@Component({
  selector: 'app-client-form-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    PageHeaderComponent,
    SkeletonRowsComponent,
    CnpjMaskDirective,
  ],
  templateUrl: './client-form.page.html',
})
export class ClientFormPage implements OnInit, HasUnsavedChanges {
  /** Vem da rota :id (withComponentInputBinding). Ausente no cadastro. */
  readonly id = input<string>();

  private readonly api = inject(ClientApi);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly form = inject(NonNullableFormBuilder).group({
    razaoSocial: ['', [Validators.required, notBlankValidator, Validators.maxLength(150)]],
    nomeFantasia: ['', [Validators.maxLength(150)]],
    cnpj: ['', [Validators.required, cnpjValidator]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    telefone: ['', [Validators.maxLength(20), phoneValidator]],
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
    const id = this.id();
    if (!id) return;
    // Modo edição: CNPJ somente leitura e sem validação (não é enviado no PUT).
    // Fica "readonly" em vez de desabilitado para continuar acessível ao leitor de tela.
    this.form.controls.cnpj.clearValidators();
    this.form.controls.cnpj.updateValueAndValidity();
    this.loading.set(true);
    this.api
      .get(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (client) => {
          this.fill(client);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          const e = asNormalizedError(error);
          this.loadError.set(e.status === 404 ? 'Cliente não encontrado' : e.message);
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
    const id = this.id();
    const request$ = id
      ? this.api.update(id, {
          razaoSocial: value.razaoSocial,
          nomeFantasia: value.nomeFantasia,
          email: value.email,
          telefone: value.telefone,
        })
      : this.api.create(value);

    this.saving.set(true);
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (client) => {
        this.saving.set(false);
        this.saved = true;
        this.notifications.success(id ? 'Cliente atualizado com sucesso' : 'Cliente cadastrado com sucesso');
        void this.router.navigate(['/clientes', client.id]);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.handleSaveError(error);
      },
    });
  }

  private handleSaveError(error: unknown): void {
    const e = asNormalizedError(error);
    if (e.status === 409 && !this.isEdit) {
      setServerError(this.form.controls.cnpj, DUPLICATE_CNPJ);
      validateAndFocus(this.form, this.host);
      return;
    }
    if (e.status === 400 && applyServerErrors(this.form, e.fieldErrors).length > 0) {
      validateAndFocus(this.form, this.host);
      return;
    }
    this.notifications.error(e.message);
  }

  private fill(client: ClientResponse): void {
    this.form.reset({
      razaoSocial: client.razaoSocial,
      nomeFantasia: client.nomeFantasia ?? '',
      cnpj: maskCnpj(client.cnpj),
      email: client.email,
      telefone: client.telefone ?? '',
    });
  }
}
