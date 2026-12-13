import io
import tempfile

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase, TestCase, override_settings
from django.urls import reverse
from PIL import Image
from rest_framework.test import APITestCase

from .admin import ARTargetAdminForm, ConteudoARAdminForm
from .models import ARTarget, ConteudoAR
from .validators import (
    MB,
    validar_audio,
    validar_imagem,
    validar_modelo_3d,
    validar_video,
)


class ArquivoComTamanho(SimpleUploadedFile):
    def __init__(self, nome, conteudo=b"teste", tamanho=None):
        super().__init__(nome, conteudo)
        if tamanho is not None:
            self.size = tamanho


def criar_imagem_teste(nome, formato="PNG"):
    buffer = io.BytesIO()
    imagem = Image.new("RGB", (10, 10), color=(255, 255, 255))
    imagem.save(buffer, format=formato)
    return SimpleUploadedFile(nome, buffer.getvalue(), content_type=f"image/{formato.lower()}")


# Testes gravam em disco temporário, nunca no bucket do Docker.
@override_settings(
    MEDIA_ROOT=tempfile.mkdtemp(),
    STORAGES={
        "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    },
)
class ConteudoApiTests(APITestCase):
    # Contrato com o front (docs/CONTRATOS.md). Mudou aqui? Mude o front, o JSON e o doc juntos.
    CONTRATO = {
        "target_index", "nft", "nome", "rotulo", "imagem", "modelo_3d",
        "escala_3d", "rotacao_3d", "audio", "video", "instagram_url",
    }  # fmt: skip

    def setUp(self):
        self.alvo = ARTarget.objects.create(
            nome="Fachada", target_index=2, imagem=ContentFile(b"x", name="f.jpg")
        )
        self.conteudo = ConteudoAR.objects.create(
            target=self.alvo,
            nome="Conheça a UNAMA",
            rotulo="Fachada",
            audio=ContentFile(b"a", name="a.mp3"),
            instagram_url="https://www.instagram.com/unama/",
        )

    def test_busca_por_target_index_devolve_urls_e_campos_vazios_como_null(self):
        resp = self.client.get("/api/v1/ar/conteudos/target/2/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["nome"], "Conheça a UNAMA")
        self.assertTrue(resp.data["audio"].startswith("http://testserver/media/audios/"))
        self.assertIsNone(resp.data["video"])
        self.assertIsNone(resp.data["modelo_3d"])
        self.assertEqual(resp.data["target_index"], 2)
        self.assertEqual(set(resp.data), self.CONTRATO)

    def test_target_inexistente_ou_inativo_retorna_404(self):
        self.assertEqual(self.client.get("/api/v1/ar/conteudos/target/9/").status_code, 404)
        self.alvo.ativo = False
        self.alvo.save()
        self.assertEqual(self.client.get("/api/v1/ar/conteudos/target/2/").status_code, 404)

    def test_lista_so_tem_ativos_e_api_nao_aceita_escrita(self):
        self.assertEqual(len(self.client.get("/api/v1/ar/conteudos/").data), 1)
        resp = self.client.post("/api/v1/ar/conteudos/", {"nome": "x"})
        self.assertEqual(resp.status_code, 405)


class ValidadoresArquivoTests(SimpleTestCase):
    def test_modelo_3d_aceita_glb_ate_10_mb_e_recusa_invalido(self):
        validar_modelo_3d(ArquivoComTamanho("personagem.glb", tamanho=10 * MB))
        validar_modelo_3d(ArquivoComTamanho("PERSONAGEM.GLB", tamanho=1024))

        with self.assertRaisesMessage(ValidationError, "Formato inválido (.obj)"):
            validar_modelo_3d(ArquivoComTamanho("personagem.obj"))

        with self.assertRaisesMessage(ValidationError, "10 MB"):
            validar_modelo_3d(ArquivoComTamanho("pesado.glb", tamanho=10 * MB + 1))

    def test_audio_aceita_mp3_e_mp4_ate_5_mb_e_recusa_invalido(self):
        validar_audio(ArquivoComTamanho("fala.mp3", tamanho=5 * MB))
        validar_audio(ArquivoComTamanho("fala.MP4", tamanho=1024))

        with self.assertRaisesMessage(ValidationError, "Formato inválido (.wav)"):
            validar_audio(ArquivoComTamanho("fala.wav"))

        with self.assertRaisesMessage(ValidationError, "5 MB"):
            validar_audio(ArquivoComTamanho("longo.mp3", tamanho=5 * MB + 1))

    def test_video_aceita_mp4_e_webm_ate_20_mb_e_recusa_invalido(self):
        validar_video(ArquivoComTamanho("intro.mp4", tamanho=20 * MB))
        validar_video(ArquivoComTamanho("intro.WEBM", tamanho=1024))

        with self.assertRaisesMessage(ValidationError, "Formato inválido (.avi)"):
            validar_video(ArquivoComTamanho("intro.avi"))

        with self.assertRaisesMessage(ValidationError, "20 MB"):
            validar_video(ArquivoComTamanho("pesado.mp4", tamanho=20 * MB + 1))

    def test_imagem_aceita_jpg_jpeg_e_png_e_recusa_invalido(self):
        validar_imagem(ArquivoComTamanho("alvo.jpg"))
        validar_imagem(ArquivoComTamanho("alvo.JPEG"))
        validar_imagem(ArquivoComTamanho("alvo.png"))

        with self.assertRaisesMessage(ValidationError, "Formato inválido (.gif)"):
            validar_imagem(ArquivoComTamanho("alvo.gif"))

        with self.assertRaisesMessage(ValidationError, "Formato inválido (.txt)"):
            validar_imagem(ArquivoComTamanho("alvo.txt"))


@override_settings(
    MEDIA_ROOT=tempfile.mkdtemp(),
    STORAGES={
        "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    },
)
class AdminValidacaoEPreviaTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.admin_user = User.objects.create_superuser(
            username="admin_teste",
            email="admin@teste.local",
            password="teste-local-admin-123",
        )
        self.alvo_ativo = ARTarget.objects.create(
            nome="Alvo Ativo",
            target_index=1,
            imagem=ContentFile(b"img1", name="ativo.jpg"),
            ativo=True,
        )
        self.alvo_inativo = ARTarget.objects.create(
            nome="Alvo Pausado",
            target_index=2,
            imagem=ContentFile(b"img2", name="pausado.png"),
            ativo=False,
        )
        self.conteudo = ConteudoAR.objects.create(
            target=self.alvo_ativo,
            nome="Conteúdo completo",
            audio=ContentFile(b"aud", name="fala.mp3"),
            video=ContentFile(b"vid", name="clipe.webm"),
        )
        self.conteudo_vazio = ConteudoAR.objects.create(
            target=self.alvo_inativo,
            nome="Conteúdo sem mídia",
        )

    def test_artarget_form_valida_imagem_jpg_e_png(self):
        form_png = ARTargetAdminForm(
            data={"nome": "Novo PNG", "target_index": 3, "ativo": True},
            files={"imagem": criar_imagem_teste("alvo.png", "PNG")},
        )
        self.assertTrue(form_png.is_valid(), form_png.errors)

        form_jpg = ARTargetAdminForm(
            data={"nome": "Novo JPG", "target_index": 4, "ativo": True},
            files={"imagem": criar_imagem_teste("alvo.jpg", "JPEG")},
        )
        self.assertTrue(form_jpg.is_valid(), form_jpg.errors)

        form_gif = ARTargetAdminForm(
            data={"nome": "Inválido GIF", "target_index": 5, "ativo": True},
            files={"imagem": criar_imagem_teste("alvo.gif", "GIF")},
        )
        self.assertFalse(form_gif.is_valid())
        self.assertIn("Formato inválido (.gif)", form_gif.errors["imagem"][0])

        form_txt = ARTargetAdminForm(
            data={"nome": "Inválido TXT", "target_index": 6, "ativo": True},
            files={"imagem": SimpleUploadedFile("alvo.txt", b"texto", content_type="text/plain")},
        )
        self.assertFalse(form_txt.is_valid())
        self.assertIn("Formato inválido (.txt)", form_txt.errors["imagem"][0])

    def test_conteudo_form_aceita_opcionais_e_valida_limites(self):
        alvo_livre = ARTarget.objects.create(
            nome="Alvo Livre",
            target_index=7,
            imagem=ContentFile(b"img3", name="livre.jpg"),
        )
        form_vazio = ConteudoARAdminForm(
            data={
                "target": alvo_livre.pk,
                "nome": "Somente texto",
                "escala_3d": 1.0,
                "rotacao_3d": "0 0 0",
            }
        )
        self.assertTrue(form_vazio.is_valid(), form_vazio.errors)

        form_valido = ConteudoARAdminForm(
            data={
                "target": alvo_livre.pk,
                "nome": "Com mídias válidas",
                "escala_3d": 1.0,
                "rotacao_3d": "0 0 0",
            },
            files={
                "modelo_3d": ArquivoComTamanho("personagem.glb", tamanho=2 * MB),
                "audio": ArquivoComTamanho("narracao.mp3", tamanho=1 * MB),
                "video": ArquivoComTamanho("institucional.webm", tamanho=4 * MB),
            },
        )
        self.assertTrue(form_valido.is_valid(), form_valido.errors)

        form_invalido = ConteudoARAdminForm(
            data={
                "target": alvo_livre.pk,
                "nome": "Com erros",
                "escala_3d": 1.0,
                "rotacao_3d": "0 0 0",
            },
            files={
                "modelo_3d": ArquivoComTamanho("modelo.glb", tamanho=11 * MB),
                "audio": ArquivoComTamanho("narracao.wav", tamanho=1 * MB),
                "video": ArquivoComTamanho("clipe.mp4", tamanho=21 * MB),
            },
        )
        self.assertFalse(form_invalido.is_valid())
        self.assertIn("10 MB", form_invalido.errors["modelo_3d"][0])
        self.assertIn("Formato inválido (.wav)", form_invalido.errors["audio"][0])
        self.assertIn("20 MB", form_invalido.errors["video"][0])

    def test_admin_lista_destaca_alvo_inativo(self):
        self.client.force_login(self.admin_user)
        resp = self.client.get(reverse("admin:ar_artarget_changelist"))
        self.assertEqual(resp.status_code, 200)
        self.assertContains(resp, "Ativo")
        self.assertContains(resp, ">Inativo</span>")

    def test_admin_exibe_previas_no_alvo_e_no_conteudo(self):
        self.client.force_login(self.admin_user)

        resp_alvo = self.client.get(reverse("admin:ar_artarget_change", args=[self.alvo_ativo.pk]))
        self.assertEqual(resp_alvo.status_code, 200)
        self.assertContains(resp_alvo, '<img src="/media/imagens/')
        self.assertContains(resp_alvo, '<audio controls preload="metadata" src="/media/audios/')
        self.assertContains(resp_alvo, '<video controls preload="metadata" src="/media/videos/')

        resp_conteudo = self.client.get(
            reverse("admin:ar_conteudoar_change", args=[self.conteudo.pk])
        )
        self.assertEqual(resp_conteudo.status_code, 200)
        self.assertContains(resp_conteudo, '<img src="/media/imagens/')
        self.assertContains(resp_conteudo, '<audio controls preload="metadata" src="/media/audios/')
        self.assertContains(resp_conteudo, '<video controls preload="metadata" src="/media/videos/')

        resp_vazio = self.client.get(
            reverse("admin:ar_conteudoar_change", args=[self.conteudo_vazio.pk])
        )
        self.assertEqual(resp_vazio.status_code, 200)
        self.assertContains(resp_vazio, "Nenhum áudio enviado.")
        self.assertContains(resp_vazio, "Nenhum vídeo enviado.")

    @override_settings(MEDIA_PUBLIC_BASE="https://cdn.exemplo.com/webar")
    def test_previa_usa_media_public_base_quando_configurado(self):
        self.client.force_login(self.admin_user)
        resp = self.client.get(reverse("admin:ar_artarget_change", args=[self.alvo_ativo.pk]))
        self.assertEqual(resp.status_code, 200)
        self.assertContains(resp, 'src="https://cdn.exemplo.com/webar/imagens/')
