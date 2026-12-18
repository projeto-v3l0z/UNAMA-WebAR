// Lógica pura da UI da experiência AR (sem acesso a DOM).

/**
 * Valida se a URL é um link https:// seguro.
 * @param {unknown} url
 * @returns {boolean}
 */
export function linkValido(url) {
  if (typeof url !== "string" || url === "") return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Retorna o rótulo do conteúdo, sem espaços nas pontas.
 * @param {{ rotulo?: unknown } | null | undefined} conteudo
 * @returns {string}
 */
export function textoRotulo(conteudo) {
  if (conteudo == null || typeof conteudo !== "object") return "";
  const { rotulo } = conteudo;
  if (typeof rotulo !== "string") return "";
  return rotulo.trim();
}

/**
 * Estado inicial da UI.
 * @returns {{ estado: "procurando", alvoAtual: null, conteudo: null }}
 */
export function estadoInicial() {
  return { estado: "procurando", alvoAtual: null, conteudo: null };
}

/**
 * Calcula o próximo estado da UI a partir de um evento.
 * Não muta o estado recebido; devolve um novo objeto.
 *
 * @param {{ estado: string, alvoAtual: number | null, conteudo: unknown }} atual
 * @param {{ tipo?: string, targetIndex?: number, conteudo?: unknown } | null | undefined} evento
 * @returns {{ estado: string, alvoAtual: number | null, conteudo: unknown }}
 */
export function proximoEstado(atual, evento) {
  const base = atual != null && typeof atual === "object" ? atual : estadoInicial();
  if (evento == null || typeof evento !== "object" || typeof evento.tipo !== "string") {
    return { ...base };
  }

  switch (evento.tipo) {
    case "encontrado":
      return {
        estado: "encontrado",
        alvoAtual: evento.targetIndex ?? null,
        conteudo: evento.conteudo ?? null,
      };

    case "perdido":
      if (evento.targetIndex === base.alvoAtual) {
        return { estado: "perdido", alvoAtual: base.alvoAtual, conteudo: null };
      }
      return { ...base };

    case "reiniciar":
      return estadoInicial();

    default:
      return { ...base };
  }
}

// implementado na etapa 2
export function iniciarUI() {}
