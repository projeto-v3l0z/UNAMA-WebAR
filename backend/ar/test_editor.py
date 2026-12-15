import io
import secrets
import tempfile
from unittest import mock

from django.contrib.admin.models import LogEntry
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.files.base import ContentFile
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase, override_settings
from django.urls import reverse
from PIL import Image

from .models import ARTarget, ConteudoAR
from .permissoes import NOME_GRUPO_EDITOR, garantir_grupo_editor


def criar_imagem_png(nome="alvo.png"):
    buffer = io.BytesIO()
    imagem = Image.new("RGB", (10, 10), color=(255, 255, 255))
    imagem.save(buffer, format="PNG")
    return SimpleUploadedFile(nome, buffer.getvalue(), content_type="image/png")


class GrupoEditorPermissoesTests(TestCase):
    def test_grupo_editor_existe_com_permissoes_restritas_a_ar(self):
        grupo = Group.objects.get(name=NOME_GRUPO_EDITOR)
        codigos = set(grupo.permissions.values_list("codename", flat=True))
        esperados = {
            "add_artarget",
            "change_artarget",
            "delete_artarget",
            "view_artarget",
            "add_conteudoar",
            "change_conteudoar",
            "delete_conteudoar",
            "view_conteudoar",
        }
        self.assertEqual(codigos, esperados)
        self.assertFalse(grupo.permissions.filter(content_type__app_label="auth").exists())


class ComandoCriarEditorTests(TestCase):
    def test_cria_usuario_editor_sem_superusuario(self):
        User = get_user_model()
        senha = secrets.token_urlsafe(12)
        saida = io.StringIO()

        with (
            mock.patch("builtins.input", side_effect=["editor_unama", "editor@unama.local"]),
            mock.patch(
                "ar.management.commands.criar_editor.getpass.getpass",
                side_effect=[senha, senha],
            ),
        ):
            call_command("criar_editor", stdout=saida)

        usuario = User.objects.get(username="editor_unama")
        self.assertTrue(usuario.is_staff)
        self.assertFalse(usuario.is_superuser)
        self.assertTrue(usuario.check_password(senha))
        self.assertTrue(usuario.groups.filter(name=NOME_GRUPO_EDITOR).exists())
        self.assertIn("editor_unama", saida.getvalue())

    def test_rejeita_entradas_invalidas_no_comando(self):
        User = get_user_model()
        senha = secrets.token_urlsafe(12)
        User.objects.create_user(username="existente", password=senha)

        with mock.patch("builtins.input", side_effect=[""]):
            with self.assertRaisesMessage(CommandError, "Informe um nome de usuário."):
                call_command("criar_editor")

        with mock.patch("builtins.input", side_effect=["existente"]):
            with self.assertRaisesMessage(CommandError, "Já existe um usuário"):
                call_command("criar_editor")

        with (
            mock.patch("builtins.input", side_effect=["novo_editor", ""]),
            mock.patch("ar.management.commands.criar_editor.getpass.getpass", side_effect=[""]),
        ):
            with self.assertRaisesMessage(CommandError, "não pode ficar vazia"):
                call_command("criar_editor")

        with (
            mock.patch("builtins.input", side_effect=["novo_editor", ""]),
            mock.patch(
                "ar.management.commands.criar_editor.getpass.getpass",
                side_effect=[senha, f"{senha}-outro"],
            ),
        ):
            with self.assertRaisesMessage(CommandError, "não coincidem"):
                call_command("criar_editor")


@override_settings(
    MEDIA_ROOT=tempfile.mkdtemp(),
    STORAGES={
        "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    },
)
class AdminEditorEHistoricoTests(TestCase):
    def setUp(self):
        User = get_user_model()
        grupo = garantir_grupo_editor()

        self.superusuario = User.objects.create_superuser(
            username="admin_geral",
            email="admin@unama.local",
            password=secrets.token_urlsafe(12),
        )
        self.editor = User.objects.create_user(
            username="editor_conteudo",
            email="editor@unama.local",
            password=secrets.token_urlsafe(12),
            is_staff=True,
            is_superuser=False,
        )
        self.editor.groups.add(grupo)

    def test_editor_nao_ve_nem_edita_usuarios(self):
        self.client.force_login(self.editor)

        resp_index = self.client.get(reverse("admin:index"))
        self.assertEqual(resp_index.status_code, 200)
        self.assertContains(resp_index, "/admin/ar/artarget/")
        self.assertContains(resp_index, "/admin/ar/conteudoar/")
        self.assertNotContains(resp_index, "/admin/auth/user/")
        self.assertNotContains(resp_index, "/admin/auth/group/")

        rotas_bloqueadas = [
            reverse("admin:auth_user_changelist"),
            reverse("admin:auth_user_add"),
            reverse("admin:auth_user_change", args=[self.superusuario.pk]),
            reverse("admin:auth_group_changelist"),
        ]
        for rota in rotas_bloqueadas:
            self.assertEqual(self.client.get(rota).status_code, 403, rota)

    def test_editor_cadastra_conteudo_e_historico_aparece(self):
        self.client.force_login(self.editor)

        resp_alvo = self.client.post(
            reverse("admin:ar_artarget_add"),
            data={
                "nome": "Bloco Central",
                "target_index": 10,
                "ativo": "on",
                "imagem": criar_imagem_png(),
                "conteudo-TOTAL_FORMS": "0",
                "conteudo-INITIAL_FORMS": "0",
                "conteudo-MIN_NUM_FORMS": "0",
                "conteudo-MAX_NUM_FORMS": "1000",
            },
        )
        self.assertEqual(resp_alvo.status_code, 302)
        alvo = ARTarget.objects.get(target_index=10)
        self.assertTrue(LogEntry.objects.filter(user=self.editor, object_id=str(alvo.pk)).exists())

        resp_conteudo = self.client.post(
            reverse("admin:ar_conteudoar_add"),
            data={
                "target": alvo.pk,
                "nome": "Boas-vindas",
                "rotulo": "Bloco Central",
                "escala_3d": 1.0,
                "rotacao_3d": "0 0 0",
            },
        )
        self.assertEqual(resp_conteudo.status_code, 302)
        conteudo = ConteudoAR.objects.get(target=alvo)

        resp_edicao = self.client.post(
            reverse("admin:ar_conteudoar_change", args=[conteudo.pk]),
            data={
                "target": alvo.pk,
                "nome": "Boas-vindas atualizado",
                "rotulo": "Bloco A",
                "escala_3d": 2.0,
                "rotacao_3d": "0 90 0",
            },
        )
        self.assertEqual(resp_edicao.status_code, 302)

        resp_tela_conteudo = self.client.get(
            reverse("admin:ar_conteudoar_change", args=[conteudo.pk])
        )
        self.assertEqual(resp_tela_conteudo.status_code, 200)
        self.assertContains(resp_tela_conteudo, "editor_conteudo")
        self.assertContains(resp_tela_conteudo, "Criado")
        self.assertContains(resp_tela_conteudo, "Alterado")

        resp_tela_alvo = self.client.get(reverse("admin:ar_artarget_change", args=[alvo.pk]))
        self.assertEqual(resp_tela_alvo.status_code, 200)
        self.assertContains(resp_tela_alvo, "editor_conteudo")
        self.assertContains(resp_tela_alvo, "Criado")
        self.assertContains(resp_tela_alvo, "Alterado")

    def test_historico_vazio_sem_logentry(self):
        alvo = ARTarget.objects.create(
            nome="Sem log",
            target_index=20,
            imagem=ContentFile(b"x", name="sem_log.png"),
        )
        conteudo = ConteudoAR.objects.create(target=alvo, nome="Conteúdo direto")

        self.client.force_login(self.editor)
        resp = self.client.get(reverse("admin:ar_conteudoar_change", args=[conteudo.pk]))
        self.assertEqual(resp.status_code, 200)
        self.assertContains(resp, "Nenhuma alteração registrada ainda.")
