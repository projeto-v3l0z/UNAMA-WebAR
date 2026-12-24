# Testes de calibração em celulares · #17

## Resultados em aparelhos físicos

Nos dois aparelhos, o painel mostrou a média de FPS e gerou o JSON com os
ajustes de escala e rotação do personagem (alvo 1).

| Aparelho | Sistema | Navegador | FPS médio | JSON ajustado |
| --- | --- | --- | ---: | --- |
| POCO X7 Pro | Android 16 | Chrome | 58,9 | `{"escala_3d":125.51,"rotacao_3d":"4 -92 90"}` |
| Galaxy A36 | Android 16 | Chrome | 40,8 | `{"escala_3d":164.11,"rotacao_3d":"-186 -269 -88"}` |

No POCO X7 Pro, nenhuma falha foi observada durante os testes. No Galaxy A36,
o personagem apresentou falhas visuais intermitentes e, em algumas tentativas,
a animação voltou ao início.

## Roteiro por aparelho

1. Com o ambiente de desenvolvimento ativo e o celular na mesma rede do PC,
   abra `https://<IP do PC>:8443/pages/page_AR.html`. Confirme que a câmera
   pede permissão e que a experiência abre sem o painel de calibração.
2. Acrescente `?debug=1` ao endereço. Confira o indicador de FPS e o estado
   **Sem alvo**. Toque no cabeçalho para recolher ou reabrir o painel.
3. Exiba [a imagem do personagem](../frontend/assets/images/imagem-personagem.jpg)
   no PC. Enquadre a imagem inteira e confira **Alvo 1**, modelo animado e
   narração. Se o navegador bloquear o áudio, teste o botão de reprodução.
4. Mantenha o alvo reconhecido por 30 segundos, com a aba ativa. Registre a
   **Média do alvo 1**. Se perder o alvo ou mudar de aba, repita a medição.
   O contador do cabeçalho mostra os FPS do último intervalo de cerca de um segundo.
5. Mova os controles de escala e de rotação X, Y e Z. Confira a mudança no
   personagem em tempo real. Toque em **Copiar JSON** e guarde o resultado.
   Se o navegador impedir a cópia, copie o texto selecionado no painel.
6. Retire a imagem do enquadramento. Confira se o modelo desaparece, se a
   narração pausa e se o painel volta a **Sem alvo**. Reenquadre a imagem e
   confira se os ajustes persistem na mesma página.
7. Mostre [a imagem da sala](../frontend/assets/images/imagem-audio.jpg).
   Confira **Alvo 2**, rótulo e áudio. Ao retirar a imagem, confira se ambos
   param. Para o **Alvo 0**, use a referência do vídeo quando disponível.
   O JSON de exemplo associa a mesma imagem aos alvos 0 e 1, com descritores
   NFT distintos. Registre como pendente se faltar a referência do vídeo.

## Conferência no admin

Abra `/admin/` pela porta 8080 ou 8443, edite o alvo correspondente e cole o
JSON inteiro em **Escala 3d** ou **Rotacao 3d**. Confira os dois campos antes
de salvar. Com os valores iniciais do personagem, o painel gera o JSON abaixo.

```json
{"escala_3d":170,"rotacao_3d":"0 0 90"}
```

## Verificação local em 24/12/2026

Os testes locais foram realizados no Chrome 159, no Windows, com câmera virtual.

- O painel apareceu com `?debug=1` e ficou oculto sem o parâmetro, com
  `?debug=0`, `?debug=01` e `?debug=true`.
- Com eventos de marcador simulados, o painel identificou os índices 0, 1 e 2,
  calculou a média de FPS e atualizou escala e rotação da entidade A-Frame.
  A cópia foi verificada com a API de área de transferência simulada, incluindo
  a alternativa manual. A colagem de teste preencheu os dois campos de uma
  cópia do formulário renderizado pelo Django.
- Ao alimentar a câmera virtual com os JPGs do personagem e da sala, a página
  continuou em **Sem alvo** durante os 15 segundos de observação por imagem.
  A tentativa em paisagem com três tamanhos de imagem teve o mesmo resultado.
  Nos celulares, foi possível calibrar o personagem. O resultado do teste
  com a imagem da sala ainda precisa ser confirmado.

## Falhas encontradas

### Galaxy A36 · Personagem instável ou animação reiniciada no alvo 1

**Resultado observado.** Durante o teste de persistência, o personagem apresentou
falhas visuais intermitentes ou a animação recomeçou do início. A média registrada
no teste foi de 40,8 FPS. Durante a falha, não foi possível observar se o painel
mudou de **Alvo 1** para **Sem alvo**.

**Resultado esperado.** Enquanto o alvo estiver reconhecido, o personagem deve
permanecer estável e a animação deve seguir seu ciclo normal.

## Bugs abertos no GitHub

A falha do Galaxy A36 está registrada somente neste relatório.
