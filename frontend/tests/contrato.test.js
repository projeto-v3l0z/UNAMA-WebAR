import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// Mesmas chaves que o teste do backend (backend/ar/tests.py). Mudou? Mude os dois e docs/CONTRATOS.md.
const CONTRATO = [
  "target_index", "nft", "nome", "rotulo", "imagem", "modelo_3d",
  "escala_3d", "rotacao_3d", "audio", "video", "instagram_url",
]; // prettier-ignore

const conteudos = JSON.parse(readFileSync(new URL("../data/content.json", import.meta.url)));

test("data/content.json segue o contrato da API", () => {
  assert.ok(Array.isArray(conteudos) && conteudos.length > 0);
  for (const item of conteudos) {
    assert.deepEqual(Object.keys(item).sort(), [...CONTRATO].sort());
    assert.equal(typeof item.target_index, "number");
    assert.equal(typeof item.escala_3d, "number");
    assert.match(item.rotacao_3d, /^-?\d+(\.\d+)? -?\d+(\.\d+)? -?\d+(\.\d+)?$/);
  }
});

test("target_index não se repete", () => {
  const indices = conteudos.map((item) => item.target_index);
  assert.equal(new Set(indices).size, indices.length);
});

test("todo arquivo citado no JSON existe em frontend/", () => {
  for (const item of conteudos) {
    for (const campo of ["imagem", "modelo_3d", "audio", "video"]) {
      if (item[campo]) readFileSync(new URL(`../${item[campo]}`, import.meta.url));
    }
    for (const ext of ["fset", "fset3", "iset"]) readFileSync(new URL(`../${item.nft}.${ext}`, import.meta.url));
  }
});
