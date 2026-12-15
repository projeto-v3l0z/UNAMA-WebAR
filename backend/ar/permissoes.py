NOME_GRUPO_EDITOR = "Editor"


def garantir_grupo_editor(app_config=None, using="default"):
    from django.apps import apps
    from django.contrib.auth.management import create_permissions
    from django.contrib.auth.models import Group, Permission
    from django.contrib.contenttypes.models import ContentType

    from .models import ARTarget, ConteudoAR

    config_ar = app_config or apps.get_app_config("ar")
    create_permissions(config_ar, verbosity=0, using=using)

    grupo, _ = Group.objects.using(using).get_or_create(name=NOME_GRUPO_EDITOR)
    tipos = ContentType.objects.db_manager(using).get_for_models(ARTarget, ConteudoAR).values()
    permissoes = Permission.objects.using(using).filter(content_type__in=tipos)
    grupo.permissions.set(permissoes)
    return grupo


def criar_grupo_editor_apos_migrate(sender, using="default", **kwargs):
    garantir_grupo_editor(app_config=sender, using=using)
