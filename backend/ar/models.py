from django.db import models


class ARTarget(models.Model):
    """Imagem que a câmera reconhece (o marcador). O `target_index` é o que o front reporta."""

    nome = models.CharField(max_length=120)
    imagem = models.ImageField(upload_to="imagens/")
    target_index = models.PositiveIntegerField(
        unique=True, help_text="Posição da imagem no pacote de alvos usado pelo front."
    )
    # shortcut: o AR.js NFT usa 3 arquivos (.fset, .fset3, .iset) com o mesmo nome-base; por ora
    # guardamos só o nome-base. Trocar por upload + geração automática quando o pipeline existir.
    descritores_nft = models.CharField(
        max_length=255,
        blank=True,
        help_text="Nome-base dos descritores NFT, sem extensão. Ex.: assets/marker/imagem-audio",
    )
    ativo = models.BooleanField(default=True)

    class Meta:
        ordering = ["target_index"]

    def __str__(self):
        return f"{self.target_index} · {self.nome}"


class ConteudoAR(models.Model):
    """O que aparece quando o alvo é reconhecido. Todo recurso é opcional."""

    target = models.OneToOneField(ARTarget, on_delete=models.CASCADE, related_name="conteudo")
    nome = models.CharField(max_length=120)
    rotulo = models.CharField(
        max_length=120, blank=True, help_text="Texto na tela. Ex.: nome da sala."
    )
    modelo_3d = models.FileField(upload_to="modelos/", blank=True)
    escala_3d = models.FloatField(default=1.0, help_text="Calibrada no celular, por alvo.")
    rotacao_3d = models.CharField(max_length=40, default="0 0 0", help_text="Graus: x y z")
    audio = models.FileField(upload_to="audios/", blank=True)
    video = models.FileField(upload_to="videos/", blank=True)
    instagram_url = models.URLField(blank=True)

    class Meta:
        ordering = ["target__target_index"]
        verbose_name = "conteúdo AR"
        verbose_name_plural = "conteúdos AR"

    def __str__(self):
        return self.nome
