// O formulário do Django tem dois campos separados. Uma colagem preenche o par
// do mesmo conteúdo, sem salvar o formulário nem alterar colagens de texto comum.
function colarCalibracao(evento) {
  const campo = evento.target;
  if (!campo.matches('input[name$="-escala_3d"], input[name$="-rotacao_3d"]')) return;

  const texto = evento.clipboardData?.getData("text/plain")?.trim();
  if (!texto?.startsWith("{")) return;
  evento.preventDefault();

  const prefixo = campo.name.slice(0, campo.name.lastIndexOf("-") + 1);
  const escala = campo.form.elements.namedItem(prefixo + "escala_3d");
  const rotacao = campo.form.elements.namedItem(prefixo + "rotacao_3d");
  if (!escala || !rotacao || escala.disabled || rotacao.disabled) return;

  let dados;
  try {
    dados = JSON.parse(texto);
  } catch {
    // JSON incompleto recebe o mesmo aviso dos valores inválidos.
  }
  if (
    !Number.isFinite(dados?.escala_3d) || dados.escala_3d <= 0 ||
    typeof dados.rotacao_3d !== "string" || dados.rotacao_3d.length > 40 ||
    !/^-?\d+(\.\d+)?( -?\d+(\.\d+)?){2}$/.test(dados.rotacao_3d)
  ) {
    campo.setCustomValidity("Cole o JSON gerado pelo painel de calibração.");
    campo.reportValidity();
    campo.setCustomValidity("");
    return;
  }

  escala.value = dados.escala_3d;
  rotacao.value = dados.rotacao_3d;
  for (const entrada of [escala, rotacao]) {
    entrada.dispatchEvent(new Event("input", { bubbles: true }));
    entrada.dispatchEvent(new Event("change", { bubbles: true }));
  }
}

function criarPainel() {
  const painel = document.createElement("details");
  painel.id = "calibracao";
  painel.open = true;
  painel.innerHTML = `
    <style>
      #calibracao {
        position: fixed; z-index: 1100; right: 10px;
        bottom: calc(82px + env(safe-area-inset-bottom));
        width: min(330px, 100vw - 20px); max-height: 55vh; overflow: auto;
        border-radius: 16px; background: rgba(4, 39, 35, .94); color: white;
        font: 14px/1.4 system-ui, sans-serif; font-variant-numeric: tabular-nums;
        box-shadow: 0 4px 20px #0003; color-scheme: dark;
      }
      #calibracao summary { padding: 13px; cursor: pointer; font-weight: 600; }
      #calibracao summary span { color: #cbef77; }
      #calibracao section { padding: 0 14px 12px; }
      #calibracao label { display: grid; grid-template-columns: 65px 1fr 48px; align-items: center; }
      #calibracao input { width: 100%; min-width: 0; margin: 0; height: 40px; accent-color: #cbef77; }
      #calibracao output { text-align: right; }
      #calibracao button, #calibracao textarea {
        box-sizing: border-box; width: 100%; margin-top: 6px; padding: 10px;
        border: 0; border-radius: 10px; font: inherit;
      }
      #calibracao button { background: #cbef77; color: #072d27; font-weight: 700; cursor: pointer; }
      #calibracao p { margin: 0; }
      #calibracao [role=status]:not(:empty) { margin-top: 8px; }
    </style>
    <summary>Calibração · <span id="indice">Sem alvo</span> · <span id="fps">— FPS</span></summary>
    <section>
      <p id="media">Média do alvo —</p>
      <div id="ajustes" hidden>
        <label>Escala<input type="range" step="any"><output></output></label>
        <label>Giro X<input type="range" min="-360" max="360" step="any"><output></output></label>
        <label>Giro Y<input type="range" min="-360" max="360" step="any"><output></output></label>
        <label>Giro Z<input type="range" min="-360" max="360" step="any"><output></output></label>
        <button type="button">Copiar JSON</button>
        <textarea aria-label="JSON de calibração" readonly hidden rows="2"></textarea>
        <p role="status"></p>
      </div>
    </section>`;
  document.body.append(painel);
  return painel;
}

// Conta os quadros da cena A-Frame. A média cobre o reconhecimento atual,
// descartando intervalos em segundo plano e reiniciando na troca de alvo.
function medirFPS(painel) {
  const fps = painel.querySelector("#fps");
  const media = painel.querySelector("#media");
  let inicio, ultimo;
  let quadros = 0;
  let total = 0;
  let indice = null;

  function reiniciar() {
    inicio = ultimo = undefined;
    quadros = total = 0;
    fps.textContent = "— FPS";
  }

  function medir(tempo) {
    if (document.hidden) return;
    if (inicio === undefined) {
      inicio = ultimo = tempo;
      return;
    }
    quadros++;
    total++;
    if (tempo - ultimo < 1000) return;
    fps.textContent = Math.round(1000 * quadros / (tempo - ultimo)) + " FPS";
    if (indice !== null) {
      const mediaAtual = (1000 * total / (tempo - inicio)).toFixed(1);
      media.textContent = `Média do alvo ${indice} · ${mediaAtual} FPS`;
    }
    ultimo = tempo;
    quadros = 0;
  }

  if (window.AFRAME) {
    AFRAME.registerComponent("medir-fps-calibracao", { tick: medir });
    const conectar = (cena) => cena.setAttribute("medir-fps-calibracao", "");
    const cena = document.querySelector("a-scene");
    if (cena) {
      conectar(cena);
    } else {
      document.addEventListener("renderstart", (evento) => conectar(evento.target), {
        once: true, capture: true,
      });
    }
  }
  document.addEventListener("visibilitychange", reiniciar);
  return (novoIndice) => {
    if (novoIndice === null && ultimo === inicio) {
      media.textContent = "Amostra inferior a 1 s";
    }
    indice = novoIndice;
    reiniciar();
    if (indice !== null) media.textContent = `Média do alvo ${indice} · medindo…`;
  };
}

function iniciarCalibracao() {
  const painel = criarPainel();
  const mudarMedicao = medirFPS(painel);
  const indice = painel.querySelector("#indice");
  const ajustes = painel.querySelector("#ajustes");
  const controles = [...painel.querySelectorAll("input")];
  const aviso = painel.querySelector("[role=status]");
  const manual = painel.querySelector("textarea");
  const ativos = new Map();
  let modelo;
  let dados;

  function limparCopia() {
    aviso.textContent = "";
    manual.hidden = true;
  }

  function exibirValores() {
    controles.forEach((controle, i) => {
      controle.nextElementSibling.value = controle.value + (i ? "°" : "");
    });
  }

  function selecionarAlvo() {
    const atual = [...ativos.values()].at(-1);
    indice.textContent = atual ? `Alvo ${atual.index}` : "Sem alvo";
    mudarMedicao(atual?.index ?? null);
    // Mantém a última calibração disponível para copiar após baixar o celular.
    for (const controle of controles) controle.disabled = !atual;
    if (!atual) return;
    limparCopia();
    dados = null;
    modelo = atual.alvo?.querySelector("[gltf-model]");
    ajustes.hidden = !modelo;
    if (!modelo) return;

    const escala = modelo.getAttribute("scale");
    const rotacao = modelo.getAttribute("rotation");
    const tamanho = escala.x ?? Number(escala.split(" ")[0]);
    const angulos = typeof rotacao === "string"
      ? rotacao.split(" ").map(Number)
      : [rotacao.x, rotacao.y, rotacao.z].map((graus) => Number(graus.toFixed(6)));
    controles[0].min = Math.min(0.01, tamanho);
    controles[0].max = Math.max(2, atual.escalaInicial * 3, tamanho);
    [tamanho, ...angulos].forEach((valor, i) => {
      const controle = controles[i];
      if (i > 0) {
        controle.min = Math.min(-360, valor);
        controle.max = Math.max(360, valor);
      }
      controle.value = valor;
    });
    dados = { escala_3d: tamanho, rotacao_3d: angulos.join(" ") };
    exibirValores();
  }

  controles.forEach((controle, i) => {
    controle.addEventListener("input", () => {
      controle.value = i ? Math.round(controle.valueAsNumber) : controle.valueAsNumber.toFixed(2);
      const [escala, ...rotacao] = controles.map((entrada) => entrada.valueAsNumber);
      dados = { escala_3d: escala, rotacao_3d: rotacao.join(" ") };
      modelo.setAttribute("scale", `${escala} ${escala} ${escala}`);
      modelo.setAttribute("rotation", dados.rotacao_3d);
      limparCopia();
      exibirValores();
    });
  });

  painel.querySelector("button").addEventListener("click", async () => {
    const copia = dados;
    const json = JSON.stringify(copia);
    try {
      await navigator.clipboard.writeText(json);
      if (dados === copia) aviso.textContent = "JSON copiado.";
    } catch {
      if (dados !== copia) return;
      manual.value = json;
      manual.hidden = false;
      manual.select();
      aviso.textContent = "Selecione o texto e copie manualmente.";
    }
  });

  function encontrado(index, alvo, conteudo) {
    if (ativos.has(index)) return;
    ativos.set(index, { index, alvo, escalaInicial: conteudo.escala_3d });
    selecionarAlvo();
  }

  function perdido(index) {
    const eraAtual = [...ativos.keys()].at(-1) === index;
    if (ativos.delete(index) && eraAtual) selecionarAlvo();
  }

  const raiz = new URL("../", import.meta.url);
  const caminho = (alvo) => new URL(alvo.getAttribute("url"), raiz).pathname;
  document.addEventListener("ar:encontrado", ({ detail }) => {
    const nft = new URL(detail.conteudo.nft, raiz).pathname;
    const alvo = [...document.querySelectorAll("a-nft")].find((item) => caminho(item) === nft);
    encontrado(detail.targetIndex, alvo, detail.conteudo);
  });
  document.addEventListener("ar:perdido", ({ detail }) => perdido(detail.targetIndex));

  // Antes da integração de scene.js, a página já contém os alvos estáticos.
  const alvos = document.querySelectorAll("a-nft[id]");
  if (!alvos.length) return;

  // A câmera pode reconhecer e perder alvos enquanto o JSON ainda está a caminho.
  // O Set conserva a ordem de reconhecimento apenas dos que continuam visíveis.
  const pendentes = new Set();
  const porAlvo = new Map();
  indice.textContent = "Carregando alvos…";
  for (const alvo of alvos) {
    alvo.addEventListener("markerFound", () => {
      const item = porAlvo.get(alvo);
      if (item) encontrado(item.target_index, alvo, item);
      else pendentes.add(alvo);
    });
    alvo.addEventListener("markerLost", () => {
      pendentes.delete(alvo);
      const item = porAlvo.get(alvo);
      if (item) perdido(item.target_index);
    });
  }

  fetch(new URL("data/content.json", raiz))
    .then((resposta) => {
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
      return resposta.json();
    })
    .then((conteudos) => {
      for (const alvo of alvos) {
        const item = conteudos.find((dado) => new URL(dado.nft, raiz).pathname === caminho(alvo));
        if (item) porAlvo.set(alvo, item);
      }
      if (!ativos.size) indice.textContent = "Sem alvo";
      for (const alvo of pendentes) {
        const item = porAlvo.get(alvo);
        if (item) encontrado(item.target_index, alvo, item);
      }
      pendentes.clear();
    })
    .catch(() => { indice.textContent = "Erro ao ler alvos"; });
}

if (location.pathname.startsWith("/admin/")) {
  document.addEventListener("paste", colarCalibracao);
} else if (new URLSearchParams(location.search).get("debug") === "1") {
  iniciarCalibracao();
}
