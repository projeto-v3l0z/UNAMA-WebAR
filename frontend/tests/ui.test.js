import assert from "node:assert/strict";
import test from "node:test";

import {
  classeDoEstado,
  estadoInicial,
  iniciarUI,
  linkValido,
  proximoEstado,
  textoDoEstado,
  textoRotulo,
} from "../js/ui.js";

test("linkValido aceita apenas URL https válida", () => {
  assert.equal(linkValido("https://www.instagram.com/computacaounamabelem/"), true);
  assert.equal(linkValido("https://example.com"), true);

  assert.equal(linkValido("http://example.com"), false);
  assert.equal(linkValido("javascript:alert(1)"), false);
  assert.equal(linkValido(""), false);
  assert.equal(linkValido(null), false);
  assert.equal(linkValido(undefined), false);
  assert.equal(linkValido(123), false);
  assert.equal(linkValido("https://"), false);
  assert.equal(linkValido("not a url"), false);
});

test("textoRotulo normaliza o rótulo do conteúdo", () => {
  assert.equal(textoRotulo({ rotulo: "Conheça a UNAMA" }), "Conheça a UNAMA");
  assert.equal(textoRotulo({ rotulo: "  Laboratório L 101  " }), "Laboratório L 101");
  assert.equal(textoRotulo({ rotulo: "" }), "");
  assert.equal(textoRotulo({ rotulo: null }), "");
  assert.equal(textoRotulo(null), "");
  assert.equal(textoRotulo(undefined), "");
  assert.equal(textoRotulo({}), "");
  assert.equal(textoRotulo({ rotulo: 42 }), "");
});

test("proximoEstado: encontrado atualiza estado, alvo e conteúdo", () => {
  const atual = estadoInicial();
  const conteudo = { rotulo: "Conheça a UNAMA" };
  const proximo = proximoEstado(atual, { tipo: "encontrado", targetIndex: 1, conteudo });

  assert.deepEqual(proximo, { estado: "encontrado", alvoAtual: 1, conteudo });
  assert.notEqual(proximo, atual);
});

test("proximoEstado: perdido do mesmo alvo volta para perdido e limpa conteúdo", () => {
  const atual = { estado: "encontrado", alvoAtual: 2, conteudo: { rotulo: "Sala" } };
  const proximo = proximoEstado(atual, { tipo: "perdido", targetIndex: 2 });

  assert.deepEqual(proximo, { estado: "perdido", alvoAtual: 2, conteudo: null });
});

test("proximoEstado: perdido de alvo diferente não altera nada", () => {
  const atual = { estado: "encontrado", alvoAtual: 1, conteudo: { rotulo: "A" } };
  const proximo = proximoEstado(atual, { tipo: "perdido", targetIndex: 0 });

  assert.deepEqual(proximo, atual);
});

test("proximoEstado: encontrado(0) -> encontrado(1) -> perdido(0) mantém o alvo 1", () => {
  let estado = estadoInicial();
  estado = proximoEstado(estado, { tipo: "encontrado", targetIndex: 0, conteudo: { rotulo: "A" } });
  estado = proximoEstado(estado, { tipo: "encontrado", targetIndex: 1, conteudo: { rotulo: "B" } });
  const aposPerdidoAntigo = proximoEstado(estado, { tipo: "perdido", targetIndex: 0 });

  assert.deepEqual(aposPerdidoAntigo, {
    estado: "encontrado",
    alvoAtual: 1,
    conteudo: { rotulo: "B" },
  });
});

test("proximoEstado: reiniciar volta ao estado inicial", () => {
  const atual = { estado: "encontrado", alvoAtual: 1, conteudo: { rotulo: "X" } };
  const proximo = proximoEstado(atual, { tipo: "reiniciar" });

  assert.deepEqual(proximo, estadoInicial());
});

test("proximoEstado: eventos inválidos devolvem estado inalterado", () => {
  const atual = { estado: "encontrado", alvoAtual: 1, conteudo: { rotulo: "X" } };

  const invalidos = [
    null,
    undefined,
    {},
    { tipo: "desconhecido" },
    { tipo: 123 },
    "encontrado",
    42,
  ];

  for (const evento of invalidos) {
    assert.deepEqual(proximoEstado(atual, evento), atual, `evento inválido: ${String(evento)}`);
  }
});

test("proximoEstado não muta o estado recebido", () => {
  const atual = { estado: "encontrado", alvoAtual: 1, conteudo: { rotulo: "Original" } };
  const copia = structuredClone(atual);

  proximoEstado(atual, { tipo: "encontrado", targetIndex: 2, conteudo: { rotulo: "Novo" } });
  proximoEstado(atual, { tipo: "perdido", targetIndex: 1 });
  proximoEstado(atual, { tipo: "reiniciar" });
  proximoEstado(atual, null);

  assert.deepEqual(atual, copia);
});

test("estadoInicial retorna um estado novo a cada chamada", () => {
  const a = estadoInicial();
  const b = estadoInicial();
  assert.deepEqual(a, b);
  assert.notEqual(a, b);
});

test("iniciarUI é exportada como função", () => {
  assert.equal(typeof iniciarUI, "function");
});

test("textoDoEstado retorna o texto fixo de cada estado", () => {
  assert.equal(textoDoEstado("procurando"), "Procurando imagem…");
  assert.equal(textoDoEstado("encontrado"), "Imagem encontrada");
  assert.equal(textoDoEstado("perdido"), "Imagem perdida, aponte de novo");
  assert.equal(textoDoEstado("desconhecido"), "Procurando imagem…");
});

test("classeDoEstado retorna a classe CSS de cada estado", () => {
  assert.equal(classeDoEstado("procurando"), "ar-ui--procurando");
  assert.equal(classeDoEstado("encontrado"), "ar-ui--encontrado");
  assert.equal(classeDoEstado("perdido"), "ar-ui--perdido");
  assert.equal(classeDoEstado("desconhecido"), "ar-ui--procurando");
});
