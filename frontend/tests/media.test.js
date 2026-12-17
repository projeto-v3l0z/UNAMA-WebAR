import assert from "node:assert/strict";
import test from "node:test";
import { resolverArquivo } from "../js/caminho.js";
import { criarMidia } from "../js/media.js";
import { aguardar, criarDocFalso } from "./dom-falso.js";

const COM_AUDIO = { audio: "assets/audio/audio-unama.mp4", video: null };
const COM_VIDEO = { audio: null, video: "assets/Unama-video.webm" };

const faixa = (doc, tag) => doc.body.querySelector(tag) ?? doc.body.querySelector("div").querySelector(tag);

test("conteúdo sem áudio e sem vídeo não gera erro nem elemento", () => {
  const doc = criarDocFalso();
  const midia = criarMidia({ audio: null, video: null }, { doc });
  midia.tocar();
  midia.parar();
  assert.equal(doc.body.filhos.length, 0);
});

test("tocar() começa do zero e parar() pausa e volta ao início", async () => {
  const doc = criarDocFalso();
  const midia = criarMidia(COM_AUDIO, { doc });
  const audio = faixa(doc, "audio");
  audio.currentTime = 42;

  midia.tocar();
  await aguardar();
  assert.equal(audio.currentTime, 0);
  assert.equal(audio.pausado, false);

  audio.currentTime = 10;
  midia.parar();
  assert.equal(audio.pausado, true);
  assert.equal(audio.currentTime, 0);
});

test("autoplay bloqueado mostra o botão; o toque nele reproduz", async () => {
  const doc = criarDocFalso();
  const midia = criarMidia(COM_AUDIO, { doc });
  const audio = faixa(doc, "audio");
  const botao = doc.body.querySelector("button");

  audio.recusarPlay = true;
  midia.tocar();
  await aguardar();
  assert.equal(botao.hidden, false);

  audio.recusarPlay = false;
  botao.dispatchEvent(new Event("click"));
  await aguardar();
  assert.equal(botao.hidden, true);
  assert.equal(audio.pausado, false);
});

test("bloqueio que termina depois do parar() não mostra o botão", async () => {
  const doc = criarDocFalso();
  const midia = criarMidia(COM_AUDIO, { doc });
  faixa(doc, "audio").recusarPlay = true;

  midia.tocar();
  midia.parar();
  await aguardar();
  assert.equal(doc.body.querySelector("button").hidden, true);
});

test("o primeiro toque carrega a mídia uma vez, sem reiniciar o que toca", async () => {
  const doc = criarDocFalso();
  const midia = criarMidia(COM_AUDIO, { doc });
  const audio = faixa(doc, "audio");

  doc.dispatchEvent(new Event("touchend"));
  doc.dispatchEvent(new Event("click"));
  assert.equal(audio.cargas, 1);

  const outro = criarDocFalso();
  criarMidia(COM_AUDIO, { doc: outro }).tocar();
  outro.dispatchEvent(new Event("touchend"));
  assert.equal(faixa(outro, "audio").cargas, 0);
  midia.parar();
});

test("vídeo fica no player, que aparece ao tocar e some ao parar", async () => {
  const doc = criarDocFalso();
  const midia = criarMidia(COM_VIDEO, { doc });
  const player = doc.body.querySelector("div");

  assert.equal(player.hidden, true);
  midia.tocar();
  await aguardar();
  assert.equal(player.hidden, false);
  midia.parar();
  assert.equal(player.hidden, true);
});

test("resolverArquivo recusa protocolos perigosos e aceita http(s)", () => {
  const raiz = "https://exemplo.test/";
  assert.equal(resolverArquivo("javascript:alert(1)", raiz), null);
  assert.equal(resolverArquivo("data:text/html,oi", raiz), null);
  assert.equal(resolverArquivo("", raiz), null);
  assert.equal(resolverArquivo(null, raiz), null);
  assert.equal(resolverArquivo("assets/a.mp3", raiz), "https://exemplo.test/assets/a.mp3");
  assert.equal(resolverArquivo("http://cdn.test/a.glb", raiz), "http://cdn.test/a.glb");
});
