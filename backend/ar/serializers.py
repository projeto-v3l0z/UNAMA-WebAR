from django.conf import settings
from rest_framework import serializers

from .models import ARTarget, ConteudoAR, Evento


def public_url(request, field):
    """URL que o navegador consegue abrir para um arquivo; vazio se o campo não tem arquivo."""
    if not field:
        return None
    base = settings.MEDIA_PUBLIC_BASE.rstrip("/")
    if base:
        return f"{base}/{field.name}"
    return request.build_absolute_uri(f"/media/{field.name}")


class ConteudoSerializer(serializers.ModelSerializer):
    target_index = serializers.IntegerField(source="target.target_index", read_only=True)
    nft = serializers.CharField(source="target.descritores_nft", read_only=True)
    imagem = serializers.SerializerMethodField()
    modelo_3d = serializers.SerializerMethodField()
    audio = serializers.SerializerMethodField()
    video = serializers.SerializerMethodField()

    class Meta:
        model = ConteudoAR
        fields = [
            "target_index",
            "nft",
            "nome",
            "rotulo",
            "imagem",
            "modelo_3d",
            "escala_3d",
            "rotacao_3d",
            "audio",
            "video",
            "instagram_url",
        ]

    def get_imagem(self, obj):
        return public_url(self.context["request"], obj.target.imagem)

    def get_modelo_3d(self, obj):
        return public_url(self.context["request"], obj.modelo_3d)

    def get_audio(self, obj):
        return public_url(self.context["request"], obj.audio)

    def get_video(self, obj):
        return public_url(self.context["request"], obj.video)


class EventoSerializer(serializers.ModelSerializer):
    """Corpo do POST de eventos. O alvo vem pelo `target_index`; alvo inativo é inexistente."""

    target_index = serializers.SlugRelatedField(
        source="target",
        slug_field="target_index",
        queryset=ARTarget.objects.filter(ativo=True),
        error_messages={"does_not_exist": "Alvo inexistente."},
    )

    class Meta:
        model = Evento
        fields = ["target_index", "tipo"]
