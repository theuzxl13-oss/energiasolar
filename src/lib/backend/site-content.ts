
import { api } from "./client";

/**
 * Conteúdo editável do site no banco da Cloudflare (um bloco JSON por chave).
 * Todos leem; só administradores gravam. Fotos ficam em /api/images/*.
 */

export const fetchSiteContent = () => api<{ key: string; value: unknown }[]>("/api/content");

/** Grava um bloco; `null` apaga (o site volta ao conteúdo padrão). */
export async function saveSiteContent(key: string, value: unknown) {
  await api(`/api/admin/content/${encodeURIComponent(key)}`, value === null ? { method: "DELETE" } : { method: "PUT", body: { value } });
}

/**
 * Troca fotos embutidas (data:...) por arquivos no servidor, devolvendo os
 * itens com os endereços. Vale para projetos e soluções; o servidor só aceita
 * administrador, JPG/PNG/WebP e até 1,5 MB por foto.
 */
export async function uploadContentImages<T extends { image?: string }>(items: T[]): Promise<T[]> {
  return Promise.all(
    items.map(async (item) => {
      if (!item.image?.startsWith("data:")) return item;
      const blob = await (await fetch(item.image)).blob();
      const { url } = await api<{ url: string }>("/api/admin/images", { method: "POST", raw: blob });
      return { ...item, image: url };
    }),
  );
}

/** Há alguém logado com o login completo (para enviar edições antigas deste navegador)? */
export async function hasSession() {
  try {
    const me = await api<{ mfa: string }>("/api/auth/me");
    return me.mfa === "ok";
  } catch {
    return false;
  }
}
