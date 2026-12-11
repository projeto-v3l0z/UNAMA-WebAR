import tempfile

from django.core.files.base import ContentFile
from django.test import override_settings
from rest_framework.test import APITestCase

from .models import ARTarget, ConteudoAR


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
