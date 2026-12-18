// Lógica pura da UI da experiência AR (sem acesso a DOM).

const TEXTOS_ESTADO = {
  procurando: "Procurando imagem…",
  encontrado: "Imagem encontrada",
  perdido: "Imagem perdida, aponte de novo",
};

const DICAS_AJUDA = [
  "Use boa iluminação.",
  "Mantenha uma distância adequada (nem muito perto nem muito longe).",
  "Deixe a imagem inteira dentro do quadro.",
  "Mantenha o celular firme.",
];

const ATRASO_PERDIDO_MS = 3000;
const CLASSES_ESTADO = ["ar-ui--procurando", "ar-ui--encontrado", "ar-ui--perdido"];

/**
 * Valida se a URL é um link https:// seguro.
 * @param {unknown} url
 * @returns {boolean}
 */
export function linkValido(url) {
  if (typeof url !== "string" || url === "") return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Retorna o rótulo do conteúdo, sem espaços nas pontas.
 * @param {{ rotulo?: unknown } | null | undefined} conteudo
 * @returns {string}
 */
export function textoRotulo(conteudo) {
  if (conteudo == null || typeof conteudo !== "object") return "";
  const { rotulo } = conteudo;
  if (typeof rotulo !== "string") return "";
  return rotulo.trim();
}

/**
 * Estado inicial da UI.
 * @returns {{ estado: "procurando", alvoAtual: null, conteudo: null }}
 */
export function estadoInicial() {
  return { estado: "procurando", alvoAtual: null, conteudo: null };
}

/**
 * Calcula o próximo estado da UI a partir de um evento.
 * Não muta o estado recebido; devolve um novo objeto.
 *
 * @param {{ estado: string, alvoAtual: number | null, conteudo: unknown }} atual
 * @param {{ tipo?: string, targetIndex?: number, conteudo?: unknown } | null | undefined} evento
 * @returns {{ estado: string, alvoAtual: number | null, conteudo: unknown }}
 */
export function proximoEstado(atual, evento) {
  const base = atual != null && typeof atual === "object" ? atual : estadoInicial();
  if (evento == null || typeof evento !== "object" || typeof evento.tipo !== "string") {
    return { ...base };
  }

  switch (evento.tipo) {
    case "encontrado":
      return {
        estado: "encontrado",
        alvoAtual: evento.targetIndex ?? null,
        conteudo: evento.conteudo ?? null,
      };

    case "perdido":
      if (evento.targetIndex === base.alvoAtual) {
        return { estado: "perdido", alvoAtual: base.alvoAtual, conteudo: null };
      }
      return { ...base };

    case "reiniciar":
      return estadoInicial();

    default:
      return { ...base };
  }
}

/**
 * Retorna o texto fixo do estado da UI.
 * @param {string} estado
 * @returns {string}
 */
export function textoDoEstado(estado) {
  return TEXTOS_ESTADO[estado] ?? TEXTOS_ESTADO.procurando;
}

/**
 * Retorna a classe CSS correspondente ao estado da UI.
 * @param {string} estado
 * @returns {string}
 */
export function classeDoEstado(estado) {
  const classe = `ar-ui--${estado}`;
  return CLASSES_ESTADO.includes(classe) ? classe : "ar-ui--procurando";
}

function garantirCss() {
  const hrefEsperado = new URL("../css/ar-ui.css", import.meta.url).href;
  const links = document.querySelectorAll('link[rel="stylesheet"]');
  for (const link of links) {
    if (link.href === hrefEsperado) return;
  }
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = hrefEsperado;
  document.head.appendChild(link);
}

function criarTexto(tag, className, texto) {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = texto;
  return el;
}

/**
 * Inicia a UI da experiência AR e devolve uma função para destruí-la.
 * É idempotente: se a UI já existir, não duplica nem registra listeners de novo.
 *
 * @returns {() => void}
 */
export function iniciarUI() {
  const existente = document.querySelector(".ar-ui");
  if (existente) {
    return () => {};
  }

  garantirCss();

  let estado = estadoInicial();
  let timerPerdido = null;

  const raiz = document.createElement("div");
  raiz.className = "ar-ui";

  const topo = document.createElement("div");
  topo.className = "ar-ui__topo";

  const status = document.createElement("div");
  status.className = "ar-ui__status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");

  const indicador = document.createElement("span");
  indicador.className = "ar-ui__indicador";
  indicador.setAttribute("aria-hidden", "true");

  const textoEstado = document.createElement("span");
  textoEstado.className = "ar-ui__texto-estado";

  status.append(indicador, textoEstado);

  const rotulo = document.createElement("p");
  rotulo.className = "ar-ui__rotulo";
  rotulo.hidden = true;

  topo.append(status, rotulo);

  const rodape = document.createElement("div");
  rodape.className = "ar-ui__rodape";

  const painel = document.createElement("section");
  painel.className = "ar-ui__painel-ajuda";
  painel.id = "ar-ui-painel-ajuda";
  painel.hidden = true;

  const painelCabecalho = document.createElement("div");
  painelCabecalho.className = "ar-ui__painel-cabecalho";

  const painelTitulo = criarTexto("h2", "ar-ui__painel-titulo", "Dicas para apontar a câmera");
  painelTitulo.id = "ar-ui-painel-ajuda-titulo";
  painel.setAttribute("aria-labelledby", painelTitulo.id);

  const botaoFechar = criarTexto("button", "ar-ui__botao-fechar", "Fechar");
  botaoFechar.type = "button";
  botaoFechar.setAttribute("aria-label", "Fechar dicas de ajuda");

  painelCabecalho.append(painelTitulo, botaoFechar);

  const listaDicas = document.createElement("ul");
  listaDicas.className = "ar-ui__dicas";
  for (const dica of DICAS_AJUDA) {
    const item = document.createElement("li");
    item.textContent = dica;
    listaDicas.appendChild(item);
  }

  painel.append(painelCabecalho, listaDicas);

  const acoes = document.createElement("div");
  acoes.className = "ar-ui__acoes";

  const botaoAjuda = criarTexto("button", "ar-ui__botao-ajuda", "Ajuda");
  botaoAjuda.type = "button";
  botaoAjuda.setAttribute("aria-label", "Abrir dicas de ajuda");
  botaoAjuda.setAttribute("aria-expanded", "false");
  botaoAjuda.setAttribute("aria-controls", painel.id);

  const botaoInstagram = document.createElement("a");
  botaoInstagram.className = "ar-ui__botao-instagram";
  botaoInstagram.target = "_blank";
  botaoInstagram.rel = "noopener noreferrer";
  botaoInstagram.textContent = "Instagram";
  botaoInstagram.hidden = true;

  acoes.append(botaoAjuda, botaoInstagram);
  rodape.append(painel, acoes);
  raiz.append(topo, rodape);

  function cancelarTimerPerdido() {
    if (timerPerdido !== null) {
      clearTimeout(timerPerdido);
      timerPerdido = null;
    }
  }

  function agendarReinicio() {
    cancelarTimerPerdido();
    timerPerdido = setTimeout(() => {
      timerPerdido = null;
      estado = proximoEstado(estado, { tipo: "reiniciar" });
      renderizar(estado);
    }, ATRASO_PERDIDO_MS);
  }

  function definirPainelAberto(aberto) {
    painel.hidden = !aberto;
    botaoAjuda.setAttribute("aria-expanded", aberto ? "true" : "false");
    botaoAjuda.setAttribute(
      "aria-label",
      aberto ? "Fechar dicas de ajuda" : "Abrir dicas de ajuda",
    );
  }

  function fecharPainel(devolverFoco = false) {
    const estavaAberto = !painel.hidden;
    definirPainelAberto(false);
    if (devolverFoco && estavaAberto) {
      botaoAjuda.focus();
    }
  }

  function renderizar(proximo) {
    for (const classe of CLASSES_ESTADO) {
      raiz.classList.remove(classe);
    }
    raiz.classList.add(classeDoEstado(proximo.estado));
    textoEstado.textContent = textoDoEstado(proximo.estado);

    const rotuloTexto = textoRotulo(proximo.conteudo);
    rotulo.textContent = rotuloTexto;
    rotulo.hidden = rotuloTexto === "";

    const urlInstagram = proximo.conteudo?.instagram_url;
    if (linkValido(urlInstagram)) {
      botaoInstagram.href = urlInstagram;
      botaoInstagram.setAttribute("aria-label", "Abrir Instagram da UNAMA em nova aba");
      botaoInstagram.hidden = false;
    } else {
      botaoInstagram.removeAttribute("href");
      botaoInstagram.hidden = true;
    }
  }

  function eventoAr(evento) {
    const detail = evento?.detail;
    const tipo = evento?.type === "ar:encontrado" ? "encontrado" : "perdido";
    const entrada = {
      tipo,
      targetIndex: detail?.targetIndex,
      conteudo: detail?.conteudo,
    };

    if (tipo === "encontrado") {
      cancelarTimerPerdido();
    }

    estado = proximoEstado(estado, entrada);
    renderizar(estado);

    if (estado.estado === "perdido") {
      agendarReinicio();
    }
  }

  function aoClicarAjuda() {
    const vaiAbrir = painel.hidden;
    definirPainelAberto(vaiAbrir);
  }

  function aoClicarFechar() {
    fecharPainel(true);
  }

  function aoTeclarDocumento(evento) {
    if (evento.key === "Escape" && !painel.hidden) {
      evento.preventDefault();
      fecharPainel(true);
    }
  }

  botaoAjuda.addEventListener("click", aoClicarAjuda);
  botaoFechar.addEventListener("click", aoClicarFechar);
  document.addEventListener("keydown", aoTeclarDocumento);
  document.addEventListener("ar:encontrado", eventoAr);
  document.addEventListener("ar:perdido", eventoAr);

  definirPainelAberto(false);
  renderizar(estado);
  document.body.appendChild(raiz);

  return function destruir() {
    cancelarTimerPerdido();
    botaoAjuda.removeEventListener("click", aoClicarAjuda);
    botaoFechar.removeEventListener("click", aoClicarFechar);
    document.removeEventListener("keydown", aoTeclarDocumento);
    document.removeEventListener("ar:encontrado", eventoAr);
    document.removeEventListener("ar:perdido", eventoAr);
    raiz.remove();
  };
}
