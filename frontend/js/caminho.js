// Pasta frontend/: os caminhos do content.json são relativos a ela.
export const RAIZ = new URL("../", import.meta.url).href;

// Converte o caminho de um arquivo em URL completa.
// Devolve null se vier vazio ou com protocolo não permitido (javascript:, data: etc.).
export function resolverArquivo(caminho, raiz = RAIZ) {
  if (typeof caminho !== "string" || caminho.trim() === "") return null;

  try {
    const url = new URL(caminho, raiz);
    const permitidos = ["http:", "https:", new URL(raiz).protocol];
    return permitidos.includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
