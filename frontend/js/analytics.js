// Avisa o backend quando algo acontece na experiência AR (para estatística).
// Contrato: docs/CONTRATOS.md, seção 2. Nunca pode atrapalhar o site: qualquer falha é ignorada.

const URL_EVENTOS = "/api/v1/ar/eventos/";

/**
 * Registra um evento de uso.
 * @param {number} targetIndex número do alvo (`target_index`)
 * @param {string} tipo reconhecido | perdido | video_iniciado | audio_iniciado | instagram_clicado
 * @returns {Promise<boolean>} true se o backend aceitou; false em qualquer falha (nunca lança)
 */
export async function registrarEvento(targetIndex, tipo) {
  try {
    const resposta = await fetch(URL_EVENTOS, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target_index: targetIndex, tipo }),
      keepalive: true, // o aviso sai mesmo se a página fechar logo depois
    });
    return resposta.ok;
  } catch {
    return false;
  }
}
