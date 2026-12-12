const URL_API ="/api/v1/ar/conteudos";
const URL_FALLBACK = new URL ("../data/content.json")
const TIMEOUT_MS = 3000;
const REGEX_ROTACAO = /^-?\d+(\.\d+)? -?\d+(\.\d+)? -?\d+(\.\d+)?$/;

const textoOuNulo =(valor) => valor === null || typeof valor === "string";

function urlSegura(valor) {
  if (valor === "") return true;
  if (typeof valor !== "string") return false;
  try {
    const { protocol } = new URL(valor);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

function validarItem(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return false;

  return (
    Number.isInteger(item.target_index) &&
    item.target_index >= 0 &&
    typeof item.nft === "string" &&
    item.nft.trim() !== "" &&
    typeof item.nome === "string" &&
    typeof item.rotulo === "string" &&
    textoOuNulo(item.imagem) &&
    textoOuNulo(item.modelo_3d) &&
    typeof item.escala_3d === "number" &&
    Number.isFinite(item.escala_3d) &&
    item.escala_3d > 0 &&
    typeof item.rotacao_3d === "string" &&
    REGEX_ROTACAO.test(item.rotacao_3d) &&
    textoOuNulo(item.audio) &&
    textoOuNulo(item.video) &&
    urlSegura(item.instagram_url)
  );
}

function filtrarConteudos(lista) {
  if (!Array.isArray(lista)) {
    throw new Error("Resposta de conteúdos não é uma lista.");
  }

  return lista.filter((item, indice) => {
    if (validarItem(item)) return true;
    console.warn(`[content] Item inválido descartado (índice ${indice}):`, item);
    return false;
  });
}