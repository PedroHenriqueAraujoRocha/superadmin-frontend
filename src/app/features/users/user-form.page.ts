import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';

import { UserApi } from '../../api/user.api';
import { asNormalizedError } from '../../core/errors/normalized-error';
import { NotificationService } from '../../core/notifications/notification.service';
import { errorMessage, setServerError, validateAndFocus } from '../../shared/forms/form-utils';
import { HasUnsavedChanges } from '../../shared/forms/unsaved-changes.guard';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { notBlankValidator, passwordMatchValidator } from '../../shared/validators/validators';

/** Cadastro de usuário do painel (Requisitos 12.5 a 12.8). */
@Component({
  selector: 'app-user-form-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule, PageHeaderComponent],
  template: `
    <div class="page">
      <app-page-header heading="Novo usuário" />

      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="form-grid">
          <mat-form-field class="full">
            <mat-label>Usuário</mat-label>
            <input matInput formControlName="username" autocomplete="off" required />
            <mat-error>{{ errorMessage(form.controls.username.errors, { required: 'Informe o usuário' }) }}</mat-error>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Senha</mat-label>
            <input matInput formControlName="password" [type]="showPassword() ? 'text' : 'password'" autocomplete="new-password" required />
            <button
              mat-icon-button
              matSuffix
              type="button"
              (click)="showPassword.set(!showPassword())"
              [attr.aria-label]="showPassword() ? 'Ocultar senhas' : 'Mostrar senhas'"
              [attr.aria-pressed]="showPassword()"
            >
              <mat-icon aria-hidden="true">{{ showPassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
            </button>
            <mat-error>{{ errorMessage(form.controls.password.errors, { required: 'Informe a senha' }) }}</mat-error>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Confirmação de senha</mat-label>
            <input matInput formControlName="confirm" [type]="showPassword() ? 'text' : 'password'" autocomplete="new-password" required />
            <mat-error>{{ errorMessage(form.controls.confirm.errors, { required: 'Confirme a senha' }) }}</mat-error>
          </mat-form-field>
        </div>

        <div class="form-actions">
          <a mat-button routerLink="/usuarios">Cancelar</a>
          <button mat-flat-button type="submit" [disabled]="saving()">{{ saving() ? 'Salvando…' : 'Salvar' }}</button>
        </div>
      </form>
    </div>
  `,
})
export class UserFormPage implements HasUnsavedChanges {
  private readonly api = inject(UserApi);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      username: ['', [Validators.required, notBlankValidator]],
      password: ['', Validators.required],
      confirm: ['', Validators.required],
    },
    { validators: passwordMatchValidator('password', 'confirm') },
  );

  protected readonly saving = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly errorMessage = errorMessage;
  private saved = false;

  hasUnsavedChanges(): boolean {
    return this.form.dirty && !this.saved;
  }

  protected submit(): void {
    if (this.saving()) return;
    if (!validateAndFocus(this.form, this.host)) return;

    const { username, password } = this.form.getRawValue();
    this.saving.set(true);
    this.api
      .create({ username: username.trim(), password })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.saved = true;
          this.notifications.success('Usuário cadastrado com sucesso');
          void this.router.navigate(['/usuarios']);
        },
        error: (error: unknown) => {
          this.saving.set(false);
          const e = asNormalizedError(error);
          if (e.status === 409) {
            setServerError(this.form.controls.username, 'Já existe um usuário com este nome');
            validateAndFocus(this.form, this.host);
          } else {
            this.notifications.error(e.message);
          }
        },
      });
  }
}
