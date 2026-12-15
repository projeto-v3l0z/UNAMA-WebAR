import tempfile

from django.core.cache import cache
from django.core.files.base import ContentFile
from django.test import override_settings
from rest_framework.test import APITestCase

from .models import ARTarget, ConteudoAR, Evento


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


class EventoApiTests(APITestCase):
    """POST /api/v1/ar/eventos/ (contrato: docs/CONTRATOS.md, seção 2)."""

    URL = "/api/v1/ar/eventos/"

    def setUp(self):
        cache.clear()  # o limite por IP fica no cache; cada teste começa do zero
        self.alvo = ARTarget.objects.create(nome="Fachada", target_index=1)

    def enviar(self, corpo):
        return self.client.post(self.URL, corpo, format="json")

    def reconhecer(self, indice=1):
        return self.enviar({"target_index": indice, "tipo": "reconhecido"})

    def test_evento_valido_retorna_201_sem_login_e_grava(self):
        resp = self.reconhecer()
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.data, {})
        evento = Evento.objects.get()
        self.assertEqual(evento.target, self.alvo)
        self.assertEqual(evento.tipo, Evento.Tipo.RECONHECIDO)
        self.assertIsNotNone(evento.criado_em)

    def test_aceita_os_cinco_tipos_do_contrato(self):
        tipos = ["reconhecido", "perdido", "video_iniciado", "audio_iniciado", "instagram_clicado"]
        for tipo in tipos:
            self.assertEqual(self.enviar({"target_index": 1, "tipo": tipo}).status_code, 201, tipo)
        self.assertEqual(Evento.objects.count(), len(tipos))

    def test_aceita_alvo_com_target_index_zero(self):
        ARTarget.objects.create(nome="Vídeo institucional", target_index=0)  # o seed usa o 0
        self.assertEqual(self.reconhecer(0).status_code, 201)
        self.assertEqual(Evento.objects.get().target.target_index, 0)

    def test_tipo_invalido_ou_ausente_retorna_400(self):
        self.assertEqual(self.enviar({"target_index": 1, "tipo": "pulou"}).status_code, 400)
        self.assertEqual(self.enviar({"target_index": 1}).status_code, 400)
        self.assertEqual(Evento.objects.count(), 0)

    def test_alvo_inexistente_inativo_ou_invalido_retorna_400(self):
        self.assertEqual(self.reconhecer(9).status_code, 400)
        self.assertEqual(self.reconhecer("abc").status_code, 400)
        self.assertEqual(self.enviar({"tipo": "reconhecido"}).status_code, 400)
        self.alvo.ativo = False
        self.alvo.save()
        self.assertEqual(self.reconhecer().status_code, 400)
        self.assertEqual(Evento.objects.count(), 0)

    def test_acima_de_60_por_minuto_retorna_429(self):
        for _ in range(60):
            self.assertEqual(self.reconhecer().status_code, 201)
        resp = self.reconhecer()
        self.assertEqual(resp.status_code, 429)
        self.assertEqual(Evento.objects.count(), 60)

    def test_so_aceita_post(self):
        self.assertEqual(self.client.get(self.URL).status_code, 405)
