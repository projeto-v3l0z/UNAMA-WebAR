// Página de marcadores: monta a galeria a partir de data/content.json (docs/CONTRATOS.md, seção 1).
const RAIZ = new URL("../", import.meta.url).href;
const URL_CONTEUDOS = new URL("data/content.json", RAIZ).href;

// Só entra na galeria o item que tem imagem. No JSON o caminho é relativo a frontend/; na API é uma URL completa.
export function listarMarcadores(conteudos, raiz = RAIZ) {
  if (!Array.isArray(conteudos)) throw new Error("A lista de conteúdos não é uma lista.");

  return conteudos
    .filter((item) => typeof item?.imagem === "string" && item.imagem.trim() !== "")
    .map((item) => ({ nome: item.nome ?? "", imagem: new URL(item.imagem, raiz).href }));
}

export async function carregarMarcadores(url = URL_CONTEUDOS) {
  const resposta = await fetch(url);
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status} ao acessar ${url}`);
  return listarMarcadores(await resposta.json());
}

function criarFolha({ nome, imagem }) {
  const folha = document.createElement("li");
  folha.className = "marker";

  const titulo = document.createElement("h2");
  titulo.textContent = nome;

  const img = document.createElement("img");
  img.src = imagem;
  img.alt = `Imagem que a câmera reconhece: ${nome}`;

  folha.append(titulo, img);
  return folha;
}

async function iniciar() {
  const galeria = document.getElementById("galeria");
  const estado = document.getElementById("estado");
  const botao = document.getElementById("imprimir");
  botao.addEventListener("click", () => window.print());

  try {
    const marcadores = await carregarMarcadores();
    const folhas = marcadores.map(criarFolha);
    galeria.append(...folhas);

    // A impressão só é liberada com as imagens prontas: antes disso a folha sairia em branco.
    const cargas = await Promise.allSettled(folhas.map((folha) => folha.querySelector("img").decode()));
    const falhas = marcadores.filter((_, i) => cargas[i].status === "rejected");
    folhas.forEach((folha, i) => cargas[i].status === "rejected" && folha.remove());

    const prontas = folhas.length - falhas.length;
    const resumo = prontas === 1 ? "1 imagem, em uma folha A4." : `${prontas} imagens, uma folha A4 para cada.`;
    const avisos = [prontas > 0 ? resumo : "Nenhuma imagem disponível para imprimir."];
    if (falhas.length > 0) {
      avisos.push(`Não carregou: ${falhas.map(({ nome }) => nome).join(", ")}. Recarregue a página para tentar de novo.`);
    }
    estado.textContent = avisos.join(" ");
    botao.disabled = prontas === 0;
  } catch (erro) {
    console.warn("[marcadores] Falha ao carregar a galeria:", erro.message);
    estado.textContent = "Não foi possível carregar as imagens. Verifique a conexão e recarregue a página.";
  }
}

// Nos testes (node --test) não existe página para montar.
if (typeof document !== "undefined") iniciar();
