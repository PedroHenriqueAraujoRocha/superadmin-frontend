import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';

import { ClientApi } from '../../../api/client.api';
import { EstablishmentDto, EstablishmentInput, PLANOS, ProductDto } from '../../../api/models';
import { ProductApi } from '../../../api/product.api';
import { asNormalizedError } from '../../../core/errors/normalized-error';
import { NotificationService } from '../../../core/notifications/notification.service';
import { applyServerErrors, errorMessage, validateAndFocus } from '../../../shared/forms/form-utils';
import { HasUnsavedChanges } from '../../../shared/forms/unsaved-changes.guard';
import { BrlPipe } from '../../../shared/pipes/format.pipes';
import { PageHeaderComponent } from '../../../shared/ui/page-header.component';
import { SkeletonRowsComponent } from '../../../shared/ui/skeleton-rows.component';
import { productLabel } from '../../../shared/util/product-label';
import { UFS } from '../../../shared/util/ufs';
import { notBlankValidator, phoneValidator } from '../../../shared/validators/validators';

interface ProductGroup {
  categoria: string;
  products: ProductDto[];
}

/** O produto que o estabelecimento já usa, quando ele não está entre os ativos oferecidos. */
interface CurrentOption {
  id: number;
  label: string;
  inactive: boolean;
}

/**
 * Cadastro e edição de estabelecimento de um cliente.
 * - /clientes/:id/estabelecimentos/novo: cadastro;
 * - /clientes/:id/estabelecimentos/:estabelecimentoId/editar: edição. Trocar o produto
 *   registra a troca no histórico de planos (feito pelo serviço client).
 */
@Component({
  selector: 'app-establishment-form-page',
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
    BrlPipe,
  ],
  templateUrl: './establishment-form.page.html',
})
export class EstablishmentFormPage implements OnInit, HasUnsavedChanges {
  /** Id do cliente (parâmetro :id da rota). */
  readonly id = input.required<string>();
  /** Id do estabelecimento; ausente no cadastro. */
  readonly estabelecimentoId = input<string>();

  private readonly clientApi = inject(ClientApi);
  private readonly productApi = inject(ProductApi);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly ufs = UFS;
  protected readonly errorMessage = errorMessage;

  protected readonly products = signal<ProductDto[]>([]);
  protected readonly productsFailed = signal(false);
  protected readonly original = signal<EstablishmentDto | null>(null);
  protected readonly clientName = signal<string | null>(null);

  /** Só produtos ativos podem ser escolhidos. */
  private readonly activeProducts = computed(() => this.products().filter((p) => (p.status ?? 'ATIVO') === 'ATIVO'));

  /** Produtos ativos agrupados por categoria, com os planos em ordem (BASIC, PLUS, PREMIUM). */
  protected readonly productGroups = computed<ProductGroup[]>(() => {
    const groups = new Map<string, ProductDto[]>();
    for (const product of this.activeProducts()) {
      const list = groups.get(product.categoriaNome) ?? [];
      list.push(product);
      groups.set(product.categoriaNome, list);
    }
    return [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
      .map(([categoria, products]) => ({
        categoria,
        products: products.sort((a, b) => PLANOS.indexOf(a.productIdentifier) - PLANOS.indexOf(b.productIdentifier)),
      }));
  });

  /** Na edição, o produto atual se não for um dos ativos (ex.: foi inativado depois). */
  protected readonly currentOption = computed<CurrentOption | null>(() => {
    const original = this.original();
    if (!original) return null;
    if (this.activeProducts().some((p) => p.id === original.produtoId)) return null;
    // Sem a lista de produtos não dá para saber se está inativo, então não alertamos.
    if (this.products().length === 0) {
      return { id: original.produtoId, label: `Produto #${original.produtoId}`, inactive: false };
    }
    const product = this.products().find((p) => p.id === original.produtoId);
    return { id: original.produtoId, label: productLabel(product, original.produtoId), inactive: product?.status === 'INATIVO' };
  });

  /** O produto escolhido precisa estar ativo, ou ser o que o estabelecimento já usa. */
  private readonly productValidator = (control: AbstractControl<number | null>): ValidationErrors | null => {
    const value = control.value;
    if (value === null || this.products().length === 0) return null;
    const allowed = this.activeProducts().some((p) => p.id === value) || this.original()?.produtoId === value;
    return allowed ? null : { inactiveProduct: 'Selecione um produto ativo' };
  };

  protected readonly form = inject(NonNullableFormBuilder).group({
    nome: ['', [Validators.required, notBlankValidator, Validators.maxLength(150)]],
    cidade: ['', [Validators.maxLength(100)]],
    uf: [''],
    telefone: ['', [Validators.maxLength(20), phoneValidator]],
    produtoId: [null as number | null, [Validators.required, this.productValidator]],
  });

  private readonly selectedProduct = toSignal(this.form.controls.produtoId.valueChanges, { initialValue: null });
  /** Na edição, avisa que trocar o produto grava uma linha nova no histórico. */
  protected readonly planWillChange = computed(() => {
    const original = this.original();
    const selected = this.selectedProduct();
    return !!original && selected !== null && selected !== original.produtoId;
  });

  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  private saved = false;

  protected get isEdit(): boolean {
    return !!this.estabelecimentoId();
  }

  ngOnInit(): void {
    const clientId = this.id();
    const establishmentId = this.estabelecimentoId();

    forkJoin({
      client: this.clientApi.get(clientId),
      establishment: establishmentId ? this.clientApi.getEstablishment(clientId, establishmentId) : of(null),
      products: this.productApi.listProducts().pipe(
        catchError(() => {
          this.productsFailed.set(true);
          return of<ProductDto[]>([]);
        }),
      ),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ client, establishment, products }) => {
          this.clientName.set(client.nomeFantasia || client.razaoSocial);
          if (!establishment && client.status !== 'ATIVO') {
            this.loadError.set('Cliente inativo: não é possível cadastrar estabelecimentos.');
          } else if (establishment && establishment.status !== 'ATIVO') {
            this.loadError.set('Estabelecimento inativo não pode ser alterado.');
          }
          this.products.set(products);
          if (establishment) {
            this.original.set(establishment);
            this.form.reset({
              nome: establishment.nome,
              cidade: establishment.cidade ?? '',
              uf: establishment.uf ?? '',
              telefone: establishment.telefone ?? '',
              produtoId: establishment.produtoId,
            });
          }
          this.loading.set(false);
        },
        error: (error: unknown) => {
          const e = asNormalizedError(error);
          this.loadError.set(e.status === 404 || e.status === 400 ? 'Cliente ou estabelecimento não encontrado' : e.message);
          this.loading.set(false);
        },
      });
  }

  /** "Tentar novamente" quando só a lista de produtos falhou. */
  protected loadProducts(): void {
    this.productApi
      .listProducts()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (products) => {
          this.products.set(products);
          this.productsFailed.set(false);
          this.form.controls.produtoId.updateValueAndValidity();
        },
        error: (error: unknown) => this.notifications.error(asNormalizedError(error).message),
      });
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty && !this.saved;
  }

  protected submit(): void {
    if (this.saving()) return;
    if (!validateAndFocus(this.form, this.host)) return;

    const value = this.form.getRawValue();
    const body: EstablishmentInput = {
      nome: value.nome,
      cidade: value.cidade,
      uf: value.uf,
      telefone: value.telefone,
      produtoId: value.produtoId as number,
    };
    const establishmentId = this.estabelecimentoId();
    const request$ = establishmentId
      ? this.clientApi.updateEstablishment(this.id(), establishmentId, body)
      : this.clientApi.createEstablishment(this.id(), body);

    this.saving.set(true);
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        this.saved = true;
        this.notifications.success(establishmentId ? 'Estabelecimento atualizado com sucesso' : 'Estabelecimento cadastrado com sucesso');
        void this.router.navigate(['/clientes', this.id()]);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        const e = asNormalizedError(error);
        if (e.status === 400 && applyServerErrors(this.form, e.fieldErrors).length > 0) {
          validateAndFocus(this.form, this.host);
          return;
        }
        this.notifications.error(e.message);
      },
    });
  }
}
