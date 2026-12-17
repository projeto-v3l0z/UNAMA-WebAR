import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { caminhoNft, montarCena } from "../js/scene.js";
import { criarDocFalso } from "./dom-falso.js";

const conteudos = JSON.parse(readFileSync(new URL("../data/content.json", import.meta.url)));
const alvos = (cena) => cena.filhos.filter((filho) => filho.tagName === "A-NFT");

test("cria um <a-nft> por item do JSON, com <a-assets> filho direto da cena", () => {
  const doc = criarDocFalso();
  const { cena, porIndice } = montarCena(conteudos, { doc });

  assert.equal(doc.body.querySelector("a-scene"), cena);
  assert.equal(cena.filhos[0].tagName, "A-ASSETS");
  assert.equal(alvos(cena).length, conteudos.length);
  assert.equal(porIndice.size, conteudos.length);
  assert.equal(porIndice.get(2).getAttribute("type"), "nft");
});

test("item novo no JSON vira alvo sem editar o HTML", () => {
  const doc = criarDocFalso();
  const novo = { ...conteudos[2], target_index: 9, nft: "assets/marker/sala-102" };
  const { porIndice } = montarCena([...conteudos, novo], { doc });
  assert.match(porIndice.get(9).getAttribute("url"), /assets\/marker\/sala-102$/);
});

test("dispara ar:encontrado e ar:perdido com targetIndex e conteudo", () => {
  const doc = criarDocFalso();
  const { porIndice } = montarCena(conteudos, { doc });
  const recebidos = [];
  for (const nome of ["ar:encontrado", "ar:perdido"]) {
    doc.addEventListener(nome, (evento) => recebidos.push([nome, evento.detail]));
  }

  porIndice.get(1).emit("markerFound");
  porIndice.get(1).emit("markerLost");

  assert.deepEqual(recebidos, [
    ["ar:encontrado", { targetIndex: 1, conteudo: conteudos[1] }],
    ["ar:perdido", { targetIndex: 1, conteudo: conteudos[1] }],
  ]);
});

test("coloca o filho (modelo 3D) dentro do alvo certo", () => {
  const doc = criarDocFalso();
  const montarFilho = (item) => (item.modelo_3d ? doc.createElement("a-entity") : null);
  const { porIndice } = montarCena(conteudos, { doc, montarFilho });

  assert.equal(porIndice.get(1).filhos.length, 1);
  assert.equal(porIndice.get(0).filhos.length, 0);
});

test("ignora nft de outro domínio e target_index repetido", (t) => {
  t.mock.method(console, "warn", () => {});
  const doc = criarDocFalso();
  const estranho = { ...conteudos[0], target_index: 5, nft: "https://evil.test/marker" };
  const repetido = { ...conteudos[1] };
  const { porIndice } = montarCena([...conteudos, estranho, repetido], { doc });

  assert.equal(porIndice.has(5), false);
  assert.equal(porIndice.size, conteudos.length);
  assert.equal(console.warn.mock.callCount(), 2);
});

test("caminhoNft devolve o caminho do site sem barra inicial", () => {
  assert.equal(caminhoNft("assets/marker/x", "https://site.test/"), "assets/marker/x");
  assert.equal(caminhoNft("assets/marker/x", "https://site.test/app/"), "app/assets/marker/x");
  assert.equal(caminhoNft("javascript:alert(1)", "https://site.test/"), null);
  assert.equal(caminhoNft("//evil.test/x", "https://site.test/"), null);
  assert.equal(caminhoNft("", "https://site.test/"), null);
});
