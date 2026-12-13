from django import forms
from django.conf import settings
from django.contrib import admin
from django.core.files.uploadedfile import UploadedFile
from django.utils.html import format_html

from .models import ARTarget, ConteudoAR
from .validators import validar_audio, validar_imagem, validar_modelo_3d, validar_video


def url_publica_midia(arquivo):
    if not arquivo or not arquivo.name:
        return ""
    base = settings.MEDIA_PUBLIC_BASE.rstrip("/")
    if base:
        return f"{base}/{arquivo.name}"
    return f"/media/{arquivo.name}"


def renderizar_previa_imagem(arquivo):
    url = url_publica_midia(arquivo)
    if not url:
        return "Nenhuma imagem enviada."
    return format_html(
        '<img src="{}" alt="Prévia da imagem" '
        'style="max-width: 240px; max-height: 240px; border: 1px solid #ddd; background: #fff;" />',
        url,
    )


def renderizar_previa_audio(arquivo):
    url = url_publica_midia(arquivo)
    if not url:
        return "Nenhum áudio enviado."
    return format_html(
        '<audio controls preload="metadata" src="{}">Seu navegador não suporta áudio.</audio>',
        url,
    )


def renderizar_previa_video(arquivo):
    url = url_publica_midia(arquivo)
    if not url:
        return "Nenhum vídeo enviado."
    return format_html(
        '<video controls preload="metadata" src="{}" '
        'style="max-width: 320px; max-height: 240px; border: 1px solid #ddd; background: #fff;">'
        "Seu navegador não suporta vídeo.</video>",
        url,
    )


class CampoImagemAlvo(forms.ImageField):
    def to_python(self, data):
        if isinstance(data, UploadedFile):
            validar_imagem(data)
        return super().to_python(data)


class ARTargetAdminForm(forms.ModelForm):
    class Meta:
        model = ARTarget
        fields = "__all__"
        field_classes = {"imagem": CampoImagemAlvo}


class ConteudoARAdminForm(forms.ModelForm):
    class Meta:
        model = ConteudoAR
        fields = "__all__"

    def clean_modelo_3d(self):
        arquivo = self.cleaned_data.get("modelo_3d")
        if isinstance(arquivo, UploadedFile):
            validar_modelo_3d(arquivo)
        return arquivo

    def clean_audio(self):
        arquivo = self.cleaned_data.get("audio")
        if isinstance(arquivo, UploadedFile):
            validar_audio(arquivo)
        return arquivo

    def clean_video(self):
        arquivo = self.cleaned_data.get("video")
        if isinstance(arquivo, UploadedFile):
            validar_video(arquivo)
        return arquivo


class ConteudoInline(admin.StackedInline):
    model = ConteudoAR
    form = ConteudoARAdminForm
    extra = 0
    readonly_fields = ("previa_audio", "previa_video")

    @admin.display(description="Prévia do áudio")
    def previa_audio(self, obj):
        return renderizar_previa_audio(obj.audio)

    @admin.display(description="Prévia do vídeo")
    def previa_video(self, obj):
        return renderizar_previa_video(obj.video)


@admin.register(ARTarget)
class ARTargetAdmin(admin.ModelAdmin):
    form = ARTargetAdminForm
    list_display = ("target_index", "nome", "status_alvo")
    list_filter = ("ativo",)
    search_fields = ("nome",)
    readonly_fields = ("previa_imagem",)
    inlines = [ConteudoInline]

    @admin.display(description="Prévia da imagem")
    def previa_imagem(self, obj):
        return renderizar_previa_imagem(obj.imagem)

    @admin.display(description="Status", ordering="ativo")
    def status_alvo(self, obj):
        if obj.ativo:
            return "Ativo"
        return format_html(
            '<span style="display: inline-block; padding: 2px 8px; border: 1px solid #b91c1c; '
            'background: #fff5f5; color: #991b1b; font-weight: 600;">{}</span>',
            "Inativo",
        )


@admin.register(ConteudoAR)
class ConteudoARAdmin(admin.ModelAdmin):
    form = ConteudoARAdminForm
    list_display = ("nome", "target", "rotulo")
    search_fields = ("nome", "rotulo", "target__nome")
    readonly_fields = ("previa_imagem", "previa_audio", "previa_video")

    @admin.display(description="Prévia da imagem")
    def previa_imagem(self, obj):
        imagem = obj.target.imagem if obj.target_id else None
        return renderizar_previa_imagem(imagem)

    @admin.display(description="Prévia do áudio")
    def previa_audio(self, obj):
        return renderizar_previa_audio(obj.audio)

    @admin.display(description="Prévia do vídeo")
    def previa_video(self, obj):
        return renderizar_previa_video(obj.video)
