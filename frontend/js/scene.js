import { RAIZ } from "./caminho.js";

const ATRIBUTOS_CENA = {
  embedded: "",
  "vr-mode-ui": "enabled: false",
  arjs: "sourceType: webcam; trackingMethod: best; debugUIEnabled: false;",
  renderer: "logarithmicDepthBuffer: true;",
};

// O worker do AR.js monta a URL como `origem + "/" + url`.
// Por isso o url do <a-nft> é um caminho do próprio site, sem a barra inicial.
// Descritor de outro domínio é recusado.
export function caminhoNft(nft, raiz = RAIZ) {
  if (typeof nft !== "string" || nft.trim() === "") return null;

  try {
    const url = new URL(nft, raiz);
    if (url.origin !== new URL(raiz).origin) return null;
    return url.pathname.replace(/^\/+/, "");
  } catch {
    return null;
  }
}

function criarAlvo(doc, conteudo, montarFilho) {
  const url = caminhoNft(conteudo.nft);
  if (!url) {
    console.warn("[scene] Alvo ignorado, nft inválido:", conteudo.nft);
    return null;
  }

  const alvo = doc.createElement("a-nft");
  alvo.setAttribute("type", "nft");
  alvo.setAttribute("url", url);
  alvo.setAttribute("smooth", "true");

  const filho = montarFilho?.(conteudo);
  if (filho) alvo.append(filho);

  const avisar = (nome) => () => {
    const detail = { targetIndex: conteudo.target_index, conteudo };
    doc.dispatchEvent(new CustomEvent(nome, { detail }));
  };
  alvo.addEventListener("markerFound", avisar("ar:encontrado"));
  alvo.addEventListener("markerLost", avisar("ar:perdido"));
  return alvo;
}

// Monta a cena inteira de uma vez e só depois a coloca na página:
// o AR.js só reconhece os <a-nft> que já existem quando a câmera liga.
export function montarCena(conteudos, { doc = document, montarFilho } = {}) {
  const cena = doc.createElement("a-scene");
  for (const [nome, valor] of Object.entries(ATRIBUTOS_CENA)) cena.setAttribute(nome, valor);
  cena.append(doc.createElement("a-assets")); // contrato: filho direto da cena

  const porIndice = new Map();
  for (const conteudo of conteudos) {
    if (porIndice.has(conteudo.target_index)) {
      console.warn("[scene] target_index repetido, ignorado:", conteudo.target_index);
      continue;
    }
    const alvo = criarAlvo(doc, conteudo, montarFilho);
    if (alvo) {
      cena.append(alvo);
      porIndice.set(conteudo.target_index, alvo);
    }
  }

  const camera = doc.createElement("a-entity");
  camera.setAttribute("camera", "");
  cena.append(camera);

  doc.body.append(cena);
  return { cena, porIndice };
}
