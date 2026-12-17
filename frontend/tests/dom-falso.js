// DOM mínimo para testar os módulos no Node, sem navegador.
class ElementoFalso extends EventTarget {
  constructor(tag) {
    super();
    this.tagName = tag.toUpperCase();
    this.filhos = [];
    this.atributos = {};
    this.hidden = false;
    this.currentTime = 0;
    this.pausado = true;
    this.cargas = 0;
    this.recusarPlay = false; // simula o navegador bloqueando o autoplay
  }

  append(...filhos) { this.filhos.push(...filhos); }
  setAttribute(nome, valor) { this.atributos[nome] = valor; }
  getAttribute(nome) { return this.atributos[nome]; }
  load() { this.cargas += 1; }
  pause() { this.pausado = true; }

  play() {
    if (this.recusarPlay) return Promise.reject(Object.assign(new Error("bloqueado"), { name: "NotAllowedError" }));
    this.pausado = false;
    return Promise.resolve();
  }

  emit(nome, detail) { this.dispatchEvent(new CustomEvent(nome, { detail })); }
  querySelector(tag) { return this.filhos.find((f) => f.tagName === tag.toUpperCase()) ?? null; }
}

export function criarDocFalso() {
  const doc = new EventTarget();
  doc.body = new ElementoFalso("body");
  doc.createElement = (tag) => new ElementoFalso(tag);
  return doc;
}

// Espera as promessas pendentes (play().then/catch) terminarem.
export const aguardar = () => new Promise((resolver) => setImmediate(resolver));
