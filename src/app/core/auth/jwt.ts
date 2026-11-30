/**
 * Lê a data de expiração (`exp`) de um JWT, sem validar a assinatura.
 *
 * Quem valida a assinatura é o servidor (Gateway e serviço user). O painel só
 * precisa saber quando o token vence, para encerrar a sessão no horário certo
 * (Requisito 2.4).
 *
 * @returns instante de expiração em milissegundos (epoch) ou `null` se o token não tiver `exp`.
 */
export function readJwtExpiration(token: string): number | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(base64UrlDecode(parts[1])) as { exp?: unknown };
    return typeof payload.exp === 'number' && Number.isFinite(payload.exp) ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

function base64UrlDecode(input: string): string {
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
