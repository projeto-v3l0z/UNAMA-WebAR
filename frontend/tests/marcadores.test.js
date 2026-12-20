import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { carregarMarcadores, listarMarcadores } from "../js/marcadores.js";

const conteudos = JSON.parse(readFileSync(new URL("../data/content.json", import.meta.url)));
const RAIZ = "https://exemplo.test/";

function simularFetch(t, resposta) {
  return t.mock.method(globalThis, "fetch", async () => resposta);
}

test("a galeria tem uma folha para cada imagem de data/content.json", () => {
  const marcadores = listarMarcadores(conteudos, RAIZ);
  assert.deepEqual(
    marcadores,
    conteudos.map(({ nome, imagem }) => ({ nome, imagem: RAIZ + imagem })),
  );
});

test("URL completa, como a da API, é mantida", () => {
  const imagem = "https://arquivos.test/media/imagens/sala.jpg";
  assert.deepEqual(listarMarcadores([{ nome: "Sala", imagem }], RAIZ), [{ nome: "Sala", imagem }]);
});

test("item sem imagem fica fora da galeria", () => {
  const itens = [{ nome: "a", imagem: null }, { nome: "b", imagem: " " }, { nome: "c" }, null, { nome: "d", imagem: "d.jpg" }];
  assert.deepEqual(listarMarcadores(itens, RAIZ), [{ nome: "d", imagem: `${RAIZ}d.jpg` }]);
});

test("carrega de data/content.json", async (t) => {
  const buscar = simularFetch(t, { ok: true, json: async () => conteudos });
  const marcadores = await carregarMarcadores();
  assert.equal(marcadores.length, conteudos.length);
  assert.match(buscar.mock.calls[0].arguments[0], /\/data\/content\.json$/);
});

test("erro HTTP e resposta que não é lista viram erro para a página avisar", async (t) => {
  simularFetch(t, { ok: false, status: 404 });
  await assert.rejects(carregarMarcadores(), /HTTP 404/);
  simularFetch(t, { ok: true, json: async () => ({ detail: "erro" }) });
  await assert.rejects(carregarMarcadores(), /não é uma lista/);
});

test("marcadores.html não tem nome de imagem fixo", () => {
  const html = readFileSync(new URL("../pages/marcadores.html", import.meta.url), "utf8");
  for (const { imagem, nome } of conteudos) {
    assert.ok(!html.includes(imagem.split("/").pop()), `imagem fixa no HTML: ${imagem}`);
    assert.ok(!html.includes(nome), `nome fixo no HTML: ${nome}`);
  }
});
