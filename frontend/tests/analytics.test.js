import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { registrarEvento } from "../js/analytics.js";

const fetchOriginal = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = fetchOriginal;
});

test("envia POST em JSON com target_index e tipo", async () => {
  const chamadas = [];
  globalThis.fetch = async (url, opcoes) => {
    chamadas.push({ url, opcoes });
    return { ok: true, status: 201 };
  };

  const enviado = await registrarEvento(1, "reconhecido");

  assert.equal(enviado, true);
  assert.equal(chamadas.length, 1);
  assert.equal(chamadas[0].url, "/api/v1/ar/eventos/");
  assert.equal(chamadas[0].opcoes.method, "POST");
  assert.equal(chamadas[0].opcoes.headers["Content-Type"], "application/json");
  assert.deepEqual(JSON.parse(chamadas[0].opcoes.body), { target_index: 1, tipo: "reconhecido" });
});

test("com a API fora do ar (fetch rejeita) não gera erro", async () => {
  globalThis.fetch = async () => {
    throw new TypeError("Failed to fetch");
  };
  assert.equal(await registrarEvento(1, "reconhecido"), false);
});

test("erro 400, 429 ou 500 da API não gera erro", async () => {
  for (const status of [400, 429, 500]) {
    globalThis.fetch = async () => ({ ok: false, status });
    assert.equal(await registrarEvento(1, "perdido"), false, `status ${status}`);
  }
});

test("sem fetch no navegador também não gera erro", async () => {
  globalThis.fetch = undefined;
  assert.equal(await registrarEvento(2, "audio_iniciado"), false);
});
