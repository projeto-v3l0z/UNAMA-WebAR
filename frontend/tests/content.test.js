import assert from "node:assert/strict";
import test from "node:test";
import { carregarConteudos } from "../js/content.js";

const ITEM_VALIDO = {
  target_index: 1,
  nft: "assets/marker/imagem-personagem",
  nome: "Personagem UNAMA",
  rotulo: "Conheça a UNAMA",
  imagem: "assets/images/imagem-personagem.jpg",
  modelo_3d: "assets/models/personagem-unama-compressed.glb",
  escala_3d: 170,
  rotacao_3d: "0 0 90",
  audio: "assets/audio/audio-unama.mp4",
  video: null,
  instagram_url: "https://www.instagram.com/unama/",
};

// Cria um objeto que simula a resposta do fetch() com status HTTP e JSON
function respostaJson(dados, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => dados,
  };
}

// Substitui o fetch global durante um teste e restaura automaticamente ao final
function simularFetch(t, implementacao) {
  const fetchOriginal = globalThis.fetch;
  globalThis.fetch = implementacao;
  t.after(() => {
    globalThis.fetch = fetchOriginal;
  });
}

test("retorna conteúdos da API quando ela responde ok", async (t) => {
  const urlsChamadas = [];
  simularFetch(t, async (url) => {
    urlsChamadas.push(url);
    return respostaJson([ITEM_VALIDO]);
  });

  const resultado = await carregarConteudos();

  assert.deepEqual(resultado, [ITEM_VALIDO]);
  assert.deepEqual(urlsChamadas, ["/api/v1/ar/conteudos/"]);
});

test("usa fallback local quando a API está fora", async (t) => {
  const urlsChamadas = [];
  simularFetch(t, async (url) => {
    urlsChamadas.push(url);
    if (url === "/api/v1/ar/conteudos/") {
      throw new Error("sem conexão");
    }
    return respostaJson([ITEM_VALIDO]);
  });

  const resultado = await carregarConteudos();

  assert.deepEqual(resultado, [ITEM_VALIDO]);
  assert.equal(urlsChamadas.length, 2);
  assert.match(urlsChamadas[1], /data\/content\.json$/);
});


// Testa se a requisição lenta é abortada pelo AbortController e cai no fallback
test("usa fallback local quando a API demora demais (timeout)", async (t) => {
  const urlsChamadas = [];
  simularFetch(t, (url, { signal }) => {
    urlsChamadas.push(url);
    if (url === "/api/v1/ar/conteudos/") {
      return new Promise((_, reject) => {
        signal.addEventListener("abort", () => reject(new Error("abortado")));
      });
    }
    return Promise.resolve(respostaJson([ITEM_VALIDO]));
  });

  const resultado = await carregarConteudos({ timeoutMs: 30 });

  assert.deepEqual(resultado, [ITEM_VALIDO]);
  assert.equal(urlsChamadas.length, 2);
});

// Descarta itens fora do contrato (incluindo XSS em instagram_url) com aviso no console
test("descarta itens inválidos ou com URL perigosa e registra aviso", async (t) => {
  const avisos = [];
  const warnOriginal = console.warn;
  console.warn = (...args) => avisos.push(args);
  t.after(() => {
    console.warn = warnOriginal;
  });

  const itemQuebrado = { ...ITEM_VALIDO, target_index: -1 };
  const itemXss = { ...ITEM_VALIDO, instagram_url: "javascript:alert(1)" };

  simularFetch(t, async () => respostaJson([ITEM_VALIDO, itemQuebrado, itemXss]));

  const resultado = await carregarConteudos();

  assert.deepEqual(resultado, [ITEM_VALIDO]);
  assert.equal(avisos.length, 2);
});
