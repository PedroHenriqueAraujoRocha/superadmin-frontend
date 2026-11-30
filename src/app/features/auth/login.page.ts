import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute, Router } from '@angular/router';

import { AuthService, safeReturnUrl } from '../../core/auth/auth.service';
import { asNormalizedError } from '../../core/errors/normalized-error';
import { ThemeService } from '../../core/theme/theme.service';
import { validateAndFocus } from '../../shared/forms/form-utils';

export const INVALID_CREDENTIALS = 'Usuário ou senha inválidos';
export const AUTH_UNAVAILABLE = 'Serviço de autenticação indisponível. Tente novamente em instantes.';

/** Tela de login (Requisito 1). */
@Component({
  selector: 'app-login-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatTooltipModule,
  ],
  templateUrl: './login.page.html',
  styleUrl: './login.page.scss',
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly theme = inject(ThemeService);

  protected readonly form = inject(NonNullableFormBuilder).group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });

  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly showPassword = signal(false);

  protected submit(): void {
    if (this.loading()) return;
    this.errorMessage.set(null);
    // Campos vazios: mostra "obrigatório" e não envia nada (Requisito 1.2).
    if (!validateAndFocus(this.form, this.host)) return;

    const { username, password } = this.form.getRawValue();
    this.loading.set(true);
    this.auth.login(username.trim(), password).subscribe({
      next: () => {
        this.loading.set(false);
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        void this.router.navigateByUrl(safeReturnUrl(returnUrl));
      },
      error: (error: unknown) => {
        this.loading.set(false);
        const { status } = asNormalizedError(error);
        // A senha é sempre limpa após falha; o username continua preenchido (Requisito 1.5).
        this.form.controls.password.reset('');
        if (status === 401 || status === 403) {
          this.errorMessage.set(INVALID_CREDENTIALS);
        } else if (status === 0 || status === 502 || status === 503 || status === 504) {
          this.errorMessage.set(AUTH_UNAVAILABLE);
        } else {
          this.errorMessage.set(asNormalizedError(error).message);
        }
      },
    });
  }
}
