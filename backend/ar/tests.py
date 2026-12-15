import csv
import tempfile
from datetime import datetime, time, timedelta
from io import StringIO

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.core.cache import cache
from django.core.files.base import ContentFile
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from .estatisticas import reconhecimentos_30_dias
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


class EstatisticasTests(TestCase):
    """Tela de estatísticas do admin, contagem por dia e exportação em CSV."""

    def setUp(self):
        # Sem senha no código: o login dos testes é forçado.
        User = get_user_model()
        self.admin = User.objects.create_superuser(username="admin-teste")
        self.client.force_login(self.admin)
        self.hoje = timezone.localdate()
        self.a = ARTarget.objects.create(nome="Fachada", target_index=1)
        self.b = ARTarget.objects.create(nome="Sala L 101", target_index=2)
        # hoje: A tem 3 reconhecimentos e 2 "perdido" (que não contam); ontem: A 1 e B 2;
        # 40 dias atrás fica fora da janela de 30 dias.
        self.evento(self.a, "reconhecido", 0, 3)
        self.evento(self.a, "perdido", 0, 2)
        self.evento(self.a, "reconhecido", 1, 1)
        self.evento(self.b, "reconhecido", 1, 2)
        self.evento(self.a, "reconhecido", 40, 5)

    def evento(self, alvo, tipo, dias_atras, quantidade):
        meio_dia = datetime.combine(self.hoje - timedelta(days=dias_atras), time(12))
        for _ in range(quantidade):
            Evento.objects.create(target=alvo, tipo=tipo, criado_em=timezone.make_aware(meio_dia))

    def test_conta_reconhecimentos_por_alvo_e_por_dia(self):
        dados = reconhecimentos_30_dias(hoje=self.hoje)
        self.assertEqual([alvo.target_index for alvo in dados["alvos"]], [1, 2])
        self.assertEqual(len(dados["linhas"]), 30)
        self.assertEqual(dados["linhas"][0]["dia"], self.hoje)
        self.assertEqual(dados["linhas"][0]["contagens"], [3, 0])  # hoje
        self.assertEqual(dados["linhas"][1]["contagens"], [1, 2])  # ontem
        self.assertEqual(dados["linhas"][1]["total"], 3)
        self.assertEqual(dados["linhas"][2]["contagens"], [0, 0])
        self.assertEqual(dados["totais"], [4, 2])  # sem o "perdido" e sem o de 40 dias atrás
        self.assertEqual(dados["total_geral"], 6)

    def test_tela_mostra_os_alvos_e_os_totais(self):
        resp = self.client.get(reverse("admin:ar_evento_estatisticas"))
        self.assertEqual(resp.status_code, 200)
        self.assertContains(resp, "Fachada")
        self.assertContains(resp, "Sala L 101")
        self.assertContains(resp, "Exportar CSV")
        self.assertEqual(resp.context["total_geral"], 6)

    def test_lista_de_eventos_tem_o_link_para_a_tela(self):
        resp = self.client.get(reverse("admin:ar_evento_changelist"))
        self.assertEqual(resp.status_code, 200)
        self.assertContains(resp, reverse("admin:ar_evento_estatisticas"))

    def test_csv_tem_cabecalho_e_os_dados_certos(self):
        resp = self.client.get(reverse("admin:ar_evento_estatisticas_csv"))
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp["Content-Type"].startswith("text/csv"))
        self.assertIn("attachment", resp["Content-Disposition"])
        linhas = list(csv.reader(resp.content.decode("utf-8-sig").splitlines(), delimiter=";"))
        self.assertEqual(linhas[0], ["data", "target_index", "alvo", "reconhecimentos"])
        self.assertEqual(len(linhas), 1 + 30 * 2)  # cabeçalho + 30 dias x 2 alvos
        self.assertEqual(linhas[1][0], (self.hoje - timedelta(days=29)).isoformat())  # mais antigo
        hoje = self.hoje.isoformat()
        ontem = (self.hoje - timedelta(days=1)).isoformat()
        self.assertIn([hoje, "1", "Fachada", "3"], linhas)
        self.assertIn([hoje, "2", "Sala L 101", "0"], linhas)
        self.assertIn([ontem, "1", "Fachada", "1"], linhas)
        self.assertIn([ontem, "2", "Sala L 101", "2"], linhas)
        total = sum(int(linha[3]) for linha in linhas[1:])
        self.assertEqual(total, 6)

    def test_sem_login_vai_para_a_tela_de_login(self):
        self.client.logout()
        for nome in ("ar_evento_estatisticas", "ar_evento_estatisticas_csv"):
            resp = self.client.get(reverse(f"admin:{nome}"))
            self.assertEqual(resp.status_code, 302, nome)
            self.assertIn("/admin/login/", resp["Location"])

    def test_staff_sem_permissao_de_ver_eventos_recebe_403(self):
        staff = get_user_model().objects.create_user(username="staff-teste", is_staff=True)
        self.client.force_login(staff)
        for nome in ("ar_evento_estatisticas", "ar_evento_estatisticas_csv"):
            self.assertEqual(self.client.get(reverse(f"admin:{nome}")).status_code, 403, nome)
        staff.user_permissions.add(Permission.objects.get(codename="view_evento"))
        staff = get_user_model().objects.get(pk=staff.pk)  # limpa o cache de permissões
        self.client.force_login(staff)
        self.assertEqual(self.client.get(reverse("admin:ar_evento_estatisticas")).status_code, 200)


class GerarEventosFalsosTests(TestCase):
    def setUp(self):
        ARTarget.objects.create(nome="Fachada", target_index=1)
        ARTarget.objects.create(nome="Sala L 101", target_index=2)

    def rodar(self, *args):
        saida = StringIO()
        call_command("gerar_eventos_falsos", *args, stdout=saida)
        return saida.getvalue()

    @override_settings(DEBUG=True)
    def test_gera_eventos_nos_ultimos_30_dias_e_a_tela_fica_com_numeros(self):
        self.rodar("--seed", "1", "--max-por-dia", "5")
        self.assertGreater(Evento.objects.count(), 0)
        inicio = timezone.localdate() - timedelta(days=29)
        for evento in Evento.objects.all():
            self.assertGreaterEqual(timezone.localtime(evento.criado_em).date(), inicio)
        self.assertGreater(reconhecimentos_30_dias()["total_geral"], 0)

    @override_settings(DEBUG=True)
    def test_mesma_seed_gera_os_mesmos_numeros_e_limpar_apaga_antes(self):
        self.rodar("--seed", "7", "--max-por-dia", "5")
        primeiro = Evento.objects.count()
        self.rodar("--seed", "7", "--max-por-dia", "5", "--limpar")
        self.assertEqual(Evento.objects.count(), primeiro)

    @override_settings(DEBUG=False)
    def test_recusa_rodar_fora_de_desenvolvimento(self):
        with self.assertRaises(CommandError):
            self.rodar()
        self.assertEqual(Evento.objects.count(), 0)
