import assert from "node:assert/strict";
import test from "node:test";
import { checarCamera } from "../js/camera-guard.js";

function navegador(t, mediaDevices, url = "https://exemplo.test", seguro = true) {
  const globais = {
    navigator: { mediaDevices },
    location: new URL(url),
    isSecureContext: seguro,
  };
  for (const [nome, value] of Object.entries(globais)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, nome);
    t.after(() => {
      if (original) Object.defineProperty(globalThis, nome, original);
      else delete globalThis[nome];
    });
    Object.defineProperty(globalThis, nome, { configurable: true, value });
  }
}

test("importar o módulo não solicita a câmera", async (t) => {
  const getUserMedia = t.mock.fn();
  navegador(t, { getUserMedia });
  await import("../js/camera-guard.js?importacao");
  assert.equal(getUserMedia.mock.callCount(), 0);
});

for (const [url, seguro] of [
  ["https://exemplo.test", true],
  ["http://localhost:8080", true],
  ["http://localhost:8080", null],
  ["https://exemplo.test", null],
]) {
  test(`somente vídeo e todas as faixas encerradas em ${url} (seguro=${seguro})`, async (t) => {
    const faixas = [{ stop: t.mock.fn() }, { stop: t.mock.fn() }];
    const getUserMedia = t.mock.fn(async () => ({ getTracks: () => faixas }));
    const dispositivos = { getUserMedia };
    navegador(t, dispositivos, url, seguro);
    assert.deepEqual(await checarCamera(), { ok: true, motivo: "ok" });
    assert.equal(getUserMedia.mock.callCount(), 1);
    const [chamada] = getUserMedia.mock.calls;
    assert.equal(chamada.this, dispositivos);
    assert.deepEqual(chamada.arguments, [{ video: true, audio: false }]);
    for (const faixa of faixas) assert.equal(faixa.stop.mock.callCount(), 1);
  });
}

for (const [url, seguro] of [
  ["http://192.168.1.2", false],
  ["http://192.168.1.2", null],
  ["https://exemplo.test", false],
  ["file:///index.html", true],
]) {
  test(`bloqueia ${url} (seguro=${seguro}) sem solicitar acesso`, async (t) => {
    const getUserMedia = t.mock.fn();
    navegador(t, { getUserMedia }, url, seguro);
    assert.deepEqual(await checarCamera(), { ok: false, motivo: "sem-https" });
    assert.equal(getUserMedia.mock.callCount(), 0);
  });
}

test("contexto inseguro tem prioridade sobre API ausente", async (t) => {
  navegador(t, undefined, "http://exemplo.test", false);
  assert.deepEqual(await checarCamera(), { ok: false, motivo: "sem-https" });
});

for (const dispositivos of [undefined, {}, { getUserMedia: true }]) {
  test(`sem suporte com mediaDevices = ${JSON.stringify(dispositivos)}`, async (t) => {
    navegador(t, dispositivos);
    assert.deepEqual(await checarCamera(), { ok: false, motivo: "sem-suporte" });
  });
}

for (const [nome, motivo] of [
  ["NotAllowedError", "permissao-negada"],
  ["NotFoundError", "sem-camera"],
  ["NotReadableError", "sem-camera"],
  ["OverconstrainedError", "sem-camera"],
  ["SecurityError", "sem-suporte"],
  ["AbortError", "erro"],
  ["ErroDesconhecido", "erro"],
]) {
  test(`${nome} resulta em ${motivo}`, async (t) => {
    navegador(t, {
      async getUserMedia() {
        throw new DOMException("Mensagem localizada", nome);
      },
    });
    assert.deepEqual(await checarCamera(), { ok: false, motivo });
  });
}

test("stream vazio não comprova acesso", async (t) => {
  navegador(t, { getUserMedia: async () => ({ getTracks: () => [] }) });
  assert.deepEqual(await checarCamera(), { ok: false, motivo: "sem-camera" });
});

test("falha ao parar uma faixa não impede parar a próxima", async (t) => {
  const segunda = { stop: t.mock.fn() };
  const primeira = { stop() { throw new Error("Falha ao parar"); } };
  navegador(t, { getUserMedia: async () => ({ getTracks: () => [primeira, segunda] }) });
  assert.deepEqual(await checarCamera(), { ok: false, motivo: "erro" });
  assert.equal(segunda.stop.mock.callCount(), 1);
});

test("falha em getTracks retorna erro e libera as faixas de vídeo acessíveis", async (t) => {
  const faixas = [{ stop: t.mock.fn() }, { stop: t.mock.fn() }];
  const stream = {
    getTracks() { throw new Error("Falha ao listar"); },
    getVideoTracks: () => faixas,
  };
  navegador(t, { getUserMedia: async () => stream });
  assert.deepEqual(await checarCamera(), { ok: false, motivo: "erro" });
  for (const faixa of faixas) assert.equal(faixa.stop.mock.callCount(), 1);
});

test("falha nas duas formas de listar as faixas retorna erro", async (t) => {
  const listar = () => { throw new Error("Falha ao listar"); };
  navegador(t, { getUserMedia: async () => ({ getTracks: listar, getVideoTracks: listar }) });
  assert.deepEqual(await checarCamera(), { ok: false, motivo: "erro" });
});
