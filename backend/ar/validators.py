from pathlib import Path

from django.core.exceptions import ValidationError

MB = 1024 * 1024

EXTENSOES_MODELO_3D = (".glb",)
LIMITE_MODELO_3D_MB = 10

EXTENSOES_AUDIO = (".mp3", ".mp4")
LIMITE_AUDIO_MB = 5

EXTENSOES_VIDEO = (".mp4", ".webm")
LIMITE_VIDEO_MB = 20

EXTENSOES_IMAGEM = (".jpg", ".jpeg", ".png")


def validar_arquivo(arquivo, extensoes_permitidas, tipo_nome, limite_mb=None):
    if not arquivo:
        return

    extensao = Path(arquivo.name).suffix.lower()
    if extensao not in extensoes_permitidas:
        permitidos = ", ".join(extensoes_permitidas)
        extensao_texto = extensao or "sem extensão"
        raise ValidationError(
            f"Formato inválido ({extensao_texto}) para {tipo_nome}. Use: {permitidos}."
        )

    tamanho = getattr(arquivo, "size", None)
    if limite_mb is not None and tamanho is not None and tamanho > limite_mb * MB:
        tamanho_mb = tamanho / MB
        raise ValidationError(
            f"Arquivo de {tipo_nome} muito grande ({tamanho_mb:.1f} MB). "
            f"O limite máximo é {limite_mb} MB."
        )


def validar_modelo_3d(arquivo):
    validar_arquivo(arquivo, EXTENSOES_MODELO_3D, "modelo 3D", LIMITE_MODELO_3D_MB)


def validar_audio(arquivo):
    validar_arquivo(arquivo, EXTENSOES_AUDIO, "áudio", LIMITE_AUDIO_MB)


def validar_video(arquivo):
    validar_arquivo(arquivo, EXTENSOES_VIDEO, "vídeo", LIMITE_VIDEO_MB)


def validar_imagem(arquivo):
    validar_arquivo(arquivo, EXTENSOES_IMAGEM, "imagem")
