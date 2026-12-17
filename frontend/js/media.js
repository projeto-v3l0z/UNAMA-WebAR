import { resolverArquivo } from "./caminho.js";

// Cria um <audio> ou <video> com o botão que aparece se o autoplay for bloqueado.
function criarFaixa(doc, tipo, url, textoBotao) {
  const elemento = doc.createElement(tipo);
  elemento.src = url;
  elemento.preload = tipo === "audio" ? "auto" : "metadata";
  elemento.setAttribute("playsinline", "");

  const botao = doc.createElement("button");
  botao.type = "button";
  botao.className = `botao-${tipo}`;
  botao.textContent = textoBotao;
  botao.hidden = true;

  let ativa = false;
  let desbloqueada = false;

  const reproduzir = () => {
    elemento.play()?.then(
      () => { botao.hidden = true; },
      // AbortError = o próprio código pausou; não é bloqueio do navegador.
      (erro) => { if (ativa && erro?.name !== "AbortError") botao.hidden = false; },
    );
  };

  botao.addEventListener("click", () => {
    elemento.muted = false;
    reproduzir();
  });

  // Celulares só liberam mídia depois de um toque. Nunca recarrega o que está tocando.
  const desbloquear = () => {
    if (ativa || desbloqueada) return;
    desbloqueada = true;
    elemento.load();
  };
  doc.addEventListener("touchend", desbloquear);
  doc.addEventListener("click", desbloquear);

  return {
    elemento,
    botao,
    tocar() {
      ativa = true;
      elemento.currentTime = 0;
      reproduzir();
    },
    parar() {
      ativa = false;
      elemento.pause();
      elemento.currentTime = 0;
      botao.hidden = true;
    },
  };
}

// Áudio e vídeo de um conteúdo. Qualquer um dos dois pode ser null.
export function criarMidia(conteudo, { doc = document } = {}) {
  const urlAudio = resolverArquivo(conteudo?.audio);
  const urlVideo = resolverArquivo(conteudo?.video);
  const faixas = [];
  let player = null;

  if (urlAudio) {
    const audio = criarFaixa(doc, "audio", urlAudio, "🔊 Ouvir áudio");
    doc.body.append(audio.elemento, audio.botao);
    faixas.push(audio);
  }

  if (urlVideo) {
    const video = criarFaixa(doc, "video", urlVideo, "Toque para reproduzir com som");
    video.elemento.controls = true;
    player = doc.createElement("div");
    player.className = "player-video";
    player.hidden = true;
    player.append(video.elemento, video.botao);
    doc.body.append(player);
    faixas.push(video);
  }

  return {
    tocar() {
      if (player) player.hidden = false;
      faixas.forEach((faixa) => faixa.tocar());
    },
    parar() {
      if (player) player.hidden = true;
      faixas.forEach((faixa) => faixa.parar());
    },
  };
}
