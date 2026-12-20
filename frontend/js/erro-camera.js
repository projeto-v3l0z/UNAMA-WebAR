const motivo = new URLSearchParams(location.search).get("motivo");
const modelo = [...document.querySelectorAll("template[data-motivo]")]
  .find(item => item.dataset.motivo === motivo);

// Sem correspondência, mantenha a ajuda genérica do HTML.
if (modelo) {
  const mensagem = document.getElementById("mensagem");
  mensagem.replaceChildren(modelo.content.cloneNode(true));
  document.title = mensagem.querySelector("h1").textContent + " | UNAMA WebAR";
}
