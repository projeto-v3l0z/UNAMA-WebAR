from django.apps import AppConfig
from django.db.models.signals import post_migrate

from .permissoes import criar_grupo_editor_apos_migrate


class ArConfig(AppConfig):
    name = "ar"
    verbose_name = "Realidade aumentada"

    def ready(self):
        post_migrate.connect(
            criar_grupo_editor_apos_migrate,
            sender=self,
            dispatch_uid="ar_garantir_grupo_editor",
        )
