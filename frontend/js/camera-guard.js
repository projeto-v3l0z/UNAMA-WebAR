function contextoSeguro() {
  const { location, isSecureContext } = globalThis;
  if (location?.protocol === "file:") return false;
  if (typeof isSecureContext === "boolean") return isSecureContext;

  // Alternativa para navegadores sem isSecureContext.
  return location?.protocol === "https:" ||
    (location?.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname));
}

function motivoDaFalha(erro) {
  switch (erro?.name) {
    case "NotAllowedError":
      return "permissao-negada";
    case "NotFoundError":
    case "NotReadableError":
    case "OverconstrainedError":
      return "sem-camera";
    case "SecurityError":
      // Captura desativada para o documento.
      return "sem-suporte";
    default:
      return "erro";
  }
}

export async function checarCamera() {
  if (!contextoSeguro()) return { ok: false, motivo: "sem-https" };

  const dispositivos = globalThis.navigator?.mediaDevices;
  if (typeof dispositivos?.getUserMedia !== "function") {
    return { ok: false, motivo: "sem-suporte" };
  }

  let stream;
  try {
    stream = await dispositivos.getUserMedia({ video: true, audio: false });
  } catch (erro) {
    return { ok: false, motivo: motivoDaFalha(erro) };
  }

  let faixas;
  let falhou = false;
  try {
    faixas = stream.getTracks();
  } catch {
    // Só solicitamos vídeo. Tente liberar essas faixas mesmo se a listagem geral falhar.
    falhou = true;
    try {
      faixas = stream.getVideoTracks();
    } catch {
      return { ok: false, motivo: "erro" };
    }
  }
  if (!falhou && !faixas.length) return { ok: false, motivo: "sem-camera" };
  for (const faixa of faixas) {
    try {
      faixa.stop();
    } catch {
      // Uma falha não deve impedir a liberação das outras faixas.
      falhou = true;
    }
  }
  return falhou ? { ok: false, motivo: "erro" } : { ok: true, motivo: "ok" };
}
