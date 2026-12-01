import { ProductDto } from '../../api/models';
import { formatBrl } from './money';

/**
 * Texto que identifica um produto nas telas de estabelecimento:
 * "Pizzaria · PLUS · R$ 99,90" (e "(inativo)" quando o produto foi inativado).
 * Se o produto não está na lista (ex.: o serviço de produtos não respondeu), mostra só o número.
 */
export function productLabel(product: ProductDto | undefined, produtoId: number): string {
  if (!product) return `Produto #${produtoId}`;
  const base = `${product.categoriaNome} · ${product.productIdentifier} · ${formatBrl(product.preco)}`.replace(/\u00a0/g, ' ');
  return product.status === 'INATIVO' ? `${base} (inativo)` : base;
}

/** Indexa produtos por id para consulta rápida. */
export function indexProducts(products: readonly ProductDto[]): Map<number, ProductDto> {
  return new Map(products.map((p) => [p.id, p]));
}
