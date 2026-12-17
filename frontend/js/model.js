import { resolverArquivo } from "./caminho.js";

const REGEX_ROTACAO = /^-?\d+(\.\d+)? -?\d+(\.\d+)? -?\d+(\.\d+)?$/;

const MENSAGENS = {
  carregando: "Carregando modelo 3D…",
  erro: "Não foi possível carregar o modelo 3D. Verifique a internet.",
};

// Atributos A-Frame do modelo. null se o conteúdo não tem modelo 3D válido.
export function atributosDoModelo(conteudo, raiz) {
  const url = resolverArquivo(conteudo?.modelo_3d, raiz);
  if (!url) return null;

  const escala = Number.isFinite(conteudo.escala_3d) && conteudo.escala_3d > 0 ? conteudo.escala_3d : 1;
  const rotacao = REGEX_ROTACAO.test(conteudo.rotacao_3d) ? conteudo.rotacao_3d : "0 0 0";

  return {
    "gltf-model": url,
    position: "0 0 0",
    rotation: rotacao,
    scale: `${escala} ${escala} ${escala}`,
    "animation-mixer": "loop: repeat",
  };
}

// Entidade A-Frame do modelo, com aviso de carregamento e de erro na tela.
// O .glb carrega em segundo plano: se a rede falhar, a câmera continua funcionando.
export function criarModelo(conteudo, { doc = document } = {}) {
  const atributos = atributosDoModelo(conteudo);
  if (!atributos) return null;

  const entidade = doc.createElement("a-entity");
  for (const [nome, valor] of Object.entries(atributos)) entidade.setAttribute(nome, valor);

  const aviso = doc.createElement("p");
  aviso.className = "aviso-modelo";
  aviso.setAttribute("role", "status");
  aviso.textContent = MENSAGENS.carregando;
  doc.body.append(aviso);

  entidade.addEventListener("model-loaded", () => { aviso.hidden = true; }, { once: true });
  entidade.addEventListener("model-error", () => {
    aviso.textContent = MENSAGENS.erro;
    aviso.setAttribute("data-estado", "erro");
    aviso.hidden = false;
  }, { once: true });

  return entidade;
}
