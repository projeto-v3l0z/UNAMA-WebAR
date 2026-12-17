import { carregarConteudos } from "./content.js";
import { criarMidia } from "./media.js";
import { criarModelo } from "./model.js";
import { montarCena } from "./scene.js";

const dica = document.querySelector("#dica");
const encontrados = new Set();
const midias = new Map();

// A dica some com qualquer alvo encontrado e volta quando todos são perdidos.
function atualizarDica() {
  dica.hidden = encontrados.size > 0;
}

function aoEncontrar({ detail }) {
  encontrados.add(detail.targetIndex);
  atualizarDica();
  midias.get(detail.targetIndex)?.tocar();
}

function aoPerder({ detail }) {
  encontrados.delete(detail.targetIndex);
  atualizarDica();
  midias.get(detail.targetIndex)?.parar();
}

async function iniciar() {
  const conteudos = await carregarConteudos();
  if (conteudos.length === 0) {
    dica.textContent = "Nenhum conteúdo disponível no momento.";
    return;
  }

  document.addEventListener("ar:encontrado", aoEncontrar);
  document.addEventListener("ar:perdido", aoPerder);

  const { porIndice } = montarCena(conteudos, { montarFilho: (conteudo) => criarModelo(conteudo) });
  for (const conteudo of conteudos) {
    if (porIndice.has(conteudo.target_index)) midias.set(conteudo.target_index, criarMidia(conteudo));
  }

  dica.textContent = "Aponte a câmera para a imagem";
}

iniciar().catch((erro) => {
  console.error("[main] Falha ao iniciar a experiência:", erro);
  dica.textContent = "Não foi possível carregar a experiência. Recarregue a página.";
});
