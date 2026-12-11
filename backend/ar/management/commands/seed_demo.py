from pathlib import Path

from django.core.files import File
from django.core.management.base import BaseCommand

from ar.models import ARTarget, ConteudoAR

ASSETS = Path("/seed-assets")

# target_index, nome, imagem, descritores NFT, rótulo, modelo 3D, áudio, vídeo
DEMO = [
    (0, "Vídeo institucional", "images/imagem-personagem.jpg", "assets/marker/pattern-marker",
     "", None, None, "Unama-video.webm"),
    (1, "Personagem UNAMA", "images/imagem-personagem.jpg", "assets/marker/imagem-personagem",
     "Conheça a UNAMA", "models/personagem-unama-compressed.glb", "audio/audio-unama.mp4", None),
    (2, "Sala L 101", "images/imagem-audio.jpg", "assets/marker/imagem-audio",
     "Laboratório L 101", None, "audio/audio-laboratorio.mp3", None),
]  # fmt: skip


def attach(field, relative):
    if relative:
        path = ASSETS / relative
        field.save(path.name, File(path.open("rb")), save=False)


class Command(BaseCommand):
    help = "Cadastra os 3 alvos de exemplo usando os arquivos de frontend/assets."

    def handle(self, *args, **options):
        for index, nome, imagem, nft, rotulo, modelo, audio, video in DEMO:
            alvo, criado = ARTarget.objects.get_or_create(
                target_index=index, defaults={"nome": nome, "descritores_nft": nft}
            )
            if criado:
                attach(alvo.imagem, imagem)
                alvo.save()
                conteudo = ConteudoAR(
                    target=alvo,
                    nome=nome,
                    rotulo=rotulo,
                    escala_3d=170 if modelo else 1.0,
                    rotacao_3d="0 0 90" if modelo else "0 0 0",
                    instagram_url="https://www.instagram.com/unama/",
                )
                attach(conteudo.modelo_3d, modelo)
                attach(conteudo.audio, audio)
                attach(conteudo.video, video)
                conteudo.save()
            self.stdout.write(f"{'criado' if criado else 'já existe'}: {index} {nome}")
