import getpass

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError

from ar.permissoes import garantir_grupo_editor


class Command(BaseCommand):
    help = "Cria um usuário com perfil Editor (permissão só em alvos e conteúdos AR)."

    def handle(self, *args, **options):
        User = get_user_model()

        nome = input("Nome de usuário: ").strip()
        if not nome:
            raise CommandError("Informe um nome de usuário.")

        if User.objects.filter(username=nome).exists():
            raise CommandError(f"Já existe um usuário com o nome '{nome}'.")

        email = input("E-mail (opcional): ").strip()
        senha = getpass.getpass("Senha: ")
        if not senha:
            raise CommandError("A senha não pode ficar vazia.")

        confirmacao = getpass.getpass("Confirme a senha: ")
        if senha != confirmacao:
            raise CommandError("As senhas não coincidem.")

        try:
            validate_password(senha, User(username=nome, email=email))
        except ValidationError as erro:
            raise CommandError("\n".join(erro.messages)) from erro

        usuario = User.objects.create_user(
            username=nome,
            email=email,
            password=senha,
            is_staff=True,
            is_superuser=False,
        )
        grupo = garantir_grupo_editor()
        usuario.groups.add(grupo)
        self.stdout.write(self.style.SUCCESS(f"Usuário editor '{nome}' criado com sucesso."))
