import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { atributosDoModelo, criarModelo } from "../js/model.js";
import { criarDocFalso } from "./dom-falso.js";

const conteudos = JSON.parse(readFileSync(new URL("../data/content.json", import.meta.url)));
const PERSONAGEM = conteudos.find((item) => item.modelo_3d);
const RAIZ = "https://exemplo.test/";

test("monta escala, rotação, caminho e animação do personagem atual", () => {
  assert.deepEqual(atributosDoModelo(PERSONAGEM, RAIZ), {
    "gltf-model": "https://exemplo.test/assets/models/personagem-unama-compressed.glb",
    position: "0 0 0",
    rotation: "0 0 90",
    scale: "170 170 170",
    "animation-mixer": "loop: repeat",
  });
});

test("sem modelo_3d devolve null sem erro", () => {
  const doc = criarDocFalso();
  assert.equal(atributosDoModelo({ modelo_3d: null }, RAIZ), null);
  assert.equal(criarModelo({ modelo_3d: null }, { doc }), null);
  assert.equal(doc.body.filhos.length, 0);
});

test("recusa caminho com protocolo perigoso", () => {
  assert.equal(atributosDoModelo({ ...PERSONAGEM, modelo_3d: "javascript:alert(1)" }, RAIZ), null);
});

test("escala e rotação inválidas caem para valores seguros", () => {
  const atributos = atributosDoModelo({ ...PERSONAGEM, escala_3d: -5, rotacao_3d: "0; visible: false" }, RAIZ);
  assert.equal(atributos.scale, "1 1 1");
  assert.equal(atributos.rotation, "0 0 0");
});

test("mostra aviso ao carregar e esconde quando o modelo chega", () => {
  const doc = criarDocFalso();
  const entidade = criarModelo(PERSONAGEM, { doc });
  const aviso = doc.body.querySelector("p");

  assert.equal(entidade.tagName, "A-ENTITY");
  assert.equal(entidade.getAttribute("scale"), "170 170 170");
  assert.match(aviso.textContent, /Carregando/);

  entidade.emit("model-loaded");
  assert.equal(aviso.hidden, true);
});

test("falha de rede troca o aviso pela mensagem de erro", () => {
  const doc = criarDocFalso();
  const entidade = criarModelo(PERSONAGEM, { doc });
  const aviso = doc.body.querySelector("p");

  entidade.emit("model-error");
  assert.match(aviso.textContent, /Não foi possível/);
  assert.equal(aviso.getAttribute("data-estado"), "erro");
  assert.equal(aviso.hidden, false);
});
