import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { CategoryDto, PLANOS, Plano, ProductDto, ProductInput, Status } from '../../api/models';
import { ProductApi } from '../../api/product.api';
import { asNormalizedError } from '../../core/errors/normalized-error';
import { NotificationService } from '../../core/notifications/notification.service';
import { errorMessage, setServerError, validateAndFocus } from '../../shared/forms/form-utils';
import { HasUnsavedChanges } from '../../shared/forms/unsaved-changes.guard';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { SkeletonRowsComponent } from '../../shared/ui/skeleton-rows.component';
import { formatDecimalPtBr, parseBrl } from '../../shared/util/money';
import { moneyValidator, notBlankValidator } from '../../shared/validators/validators';

export const CATEGORY_GONE = 'A categoria selecionada não existe mais';
export const CATEGORY_REJECTED = 'A categoria selecionada está inativa ou os dados foram recusados pelo serviço';

/** Cadastro e edição de Produto/Plano (Requisito 11). */
@Component({
  selector: 'app-product-form-page',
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
  templateUrl: './product-form.page.html',
})
export class ProductFormPage implements OnInit, HasUnsavedChanges {
  readonly id = input<string>();

  private readonly api = inject(ProductApi);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly planos = PLANOS;
  protected readonly categories = signal<CategoryDto[]>([]);
  /** Só categorias ATIVAS podem ser escolhidas (Requisito 11.2). */
  protected readonly activeCategories = computed(() =>
    this.categories()
      .filter((c) => (c.status ?? 'ATIVO') === 'ATIVO')
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
  );
  /** Na edição, a categoria atual do produto, se ela estiver inativa (Requisito 11.3). */
  protected readonly inactiveCurrentCategory = signal<{ id: number; nome: string } | null>(null);

  /** A categoria escolhida precisa estar na lista de ativas. */
  private readonly activeCategoryValidator = (control: AbstractControl<number | null>): ValidationErrors | null => {
    const id = control.value;
    if (id === null || this.categories().length === 0) return null;
    return this.activeCategories().some((c) => c.id === id) ? null : { inactiveCategory: 'Selecione uma categoria ativa' };
  };

  protected readonly form = inject(NonNullableFormBuilder).group({
    productIdentifier: [null as Plano | null, Validators.required],
    nome: ['', [Validators.required, notBlankValidator]],
    descricao: ['', [Validators.required, notBlankValidator]],
    preco: ['', [Validators.required, moneyValidator]],
    categoriaId: [null as number | null, [Validators.required, this.activeCategoryValidator]],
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
    if (!this.id()) {
      this.loadCategories();
      return;
    }
    // Edição: carrega o produto e as categorias juntos, para saber se a categoria atual está inativa.
    this.loading.set(true);
    forkJoin({ product: this.api.getProduct(Number(this.id())), categories: this.api.listCategories() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ product, categories }) => {
          this.categories.set(categories);
          this.fill(product);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          const e = asNormalizedError(error);
          this.loadError.set(e.status === 404 || e.status === 400 ? 'Produto não encontrado' : e.message);
          this.loading.set(false);
        },
      });
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty && !this.saved;
  }

  /** Mostra o preço formatado ao sair do campo ("99,9" vira "99,90"). */
  protected formatPrice(): void {
    const control = this.form.controls.preco;
    const value = parseBrl(control.value);
    if (value !== null) control.setValue(formatDecimalPtBr(value));
  }

  protected submit(): void {
    if (this.saving()) return;
    if (!validateAndFocus(this.form, this.host)) return;

    const value = this.form.getRawValue();
    const body: ProductInput = {
      productIdentifier: value.productIdentifier as Plano,
      nome: value.nome.trim(),
      descricao: value.descricao.trim(),
      preco: parseBrl(value.preco) as number,
      categoriaId: value.categoriaId as number,
    };
    if (this.isEdit) body.status = value.status;

    const request$ = this.isEdit ? this.api.updateProduct(Number(this.id()), body) : this.api.createProduct(body);
    this.saving.set(true);
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        this.saved = true;
        this.notifications.success(this.isEdit ? 'Produto atualizado com sucesso' : 'Produto cadastrado com sucesso');
        void this.router.navigate(['/produtos']);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.handleSaveError(error, body);
      },
    });
  }

  private handleSaveError(error: unknown, body: ProductInput): void {
    const e = asNormalizedError(error);
    const controls = this.form.controls;
    switch (e.status) {
      case 409: {
        // Plano repetido na mesma categoria (Requisito 11.7).
        const categoria = this.categories().find((c) => c.id === body.categoriaId)?.nome ?? '';
        const message = `Já existe o plano ${body.productIdentifier} na categoria ${categoria}`;
        setServerError(controls.productIdentifier, message);
        setServerError(controls.categoriaId, message);
        validateAndFocus(this.form, this.host);
        return;
      }
      case 404:
        // Categoria apagada entre o carregamento e o envio (Requisito 11.8).
        setServerError(controls.categoriaId, CATEGORY_GONE);
        this.notifications.error(CATEGORY_GONE);
        this.loadCategories();
        return;
      case 400:
        // Categoria inativada por outra pessoa, ou dados recusados (Requisito 11.9).
        this.notifications.error(CATEGORY_REJECTED);
        this.loadCategories();
        return;
      default:
        this.notifications.error(e.message);
    }
  }

  private loadCategories(): void {
    this.api
      .listCategories()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.categories.set(list);
          this.form.controls.categoriaId.updateValueAndValidity();
        },
        error: (error: unknown) => this.notifications.error(asNormalizedError(error).message),
      });
  }

  private fill(product: ProductDto): void {
    this.form.reset({
      productIdentifier: product.productIdentifier,
      nome: product.nome,
      descricao: product.descricao,
      preco: formatDecimalPtBr(product.preco),
      categoriaId: product.categoriaId,
      status: product.status ?? 'ATIVO',
    });
    // Se a categoria atual estiver inativa, mostra o aviso; o validador obriga a escolher outra.
    const current = this.categories().find((c) => c.id === product.categoriaId);
    const inactive = current?.status === 'INATIVO';
    this.inactiveCurrentCategory.set(inactive ? { id: current.id, nome: current.nome } : null);
    if (inactive) this.form.controls.categoriaId.markAsTouched();
  }
}
