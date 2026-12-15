from django.contrib import admin
from django.contrib.admin.models import ADDITION, CHANGE, DELETION, LogEntry
from django.contrib.contenttypes.models import ContentType
from django.db.models import Q
from django.utils import timezone
from django.utils.html import format_html, format_html_join

from .models import ARTarget, ConteudoAR

ACOES_HISTORICO = {
    ADDITION: "Criado",
    CHANGE: "Alterado",
    DELETION: "Excluído",
}


def buscar_historico(obj):
    if not obj or not obj.pk:
        return []

    ct_alvo = ContentType.objects.get_for_model(ARTarget)
    ct_conteudo = ContentType.objects.get_for_model(ConteudoAR)

    if isinstance(obj, ARTarget):
        filtro = Q(content_type=ct_alvo, object_id=str(obj.pk))
        conteudo_pk = (
            ConteudoAR.objects.filter(target_id=obj.pk).values_list("pk", flat=True).first()
        )
        if conteudo_pk:
            filtro |= Q(content_type=ct_conteudo, object_id=str(conteudo_pk))
    else:
        filtro = Q(content_type=ct_conteudo, object_id=str(obj.pk))
        if obj.target_id:
            filtro |= Q(content_type=ct_alvo, object_id=str(obj.target_id))

    registros = LogEntry.objects.filter(filtro).select_related("user").order_by("-action_time")
    return list(registros[:20])


def renderizar_historico(obj):
    registros = buscar_historico(obj)
    if not registros:
        return "Nenhuma alteração registrada ainda."

    linhas = format_html_join(
        "",
        "<tr>"
        '<td style="padding: 6px 10px; border-top: 1px solid #ddd;">{}</td>'
        '<td style="padding: 6px 10px; border-top: 1px solid #ddd;">{}</td>'
        '<td style="padding: 6px 10px; border-top: 1px solid #ddd;">{}</td>'
        '<td style="padding: 6px 10px; border-top: 1px solid #ddd;">{}</td>'
        "</tr>",
        (
            (
                timezone.localtime(item.action_time).strftime("%d/%m/%Y %H:%M"),
                item.user.get_username() if item.user else "Sistema",
                ACOES_HISTORICO.get(item.action_flag, "Alterado"),
                item.get_change_message() or "—",
            )
            for item in registros
        ),
    )

    return format_html(
        '<table style="width: 100%; border-collapse: collapse; background: #fff; '
        'border: 1px solid #ddd;">'
        "<thead><tr>"
        '<th style="text-align: left; padding: 6px 10px; background: #fff;">Data</th>'
        '<th style="text-align: left; padding: 6px 10px; background: #fff;">Usuário</th>'
        '<th style="text-align: left; padding: 6px 10px; background: #fff;">Ação</th>'
        '<th style="text-align: left; padding: 6px 10px; background: #fff;">Detalhes</th>'
        "</tr></thead>"
        "<tbody>{}</tbody>"
        "</table>",
        linhas,
    )


class ConteudoInline(admin.StackedInline):
    model = ConteudoAR
    extra = 0


@admin.register(ARTarget)
class ARTargetAdmin(admin.ModelAdmin):
    list_display = ("target_index", "nome", "ativo")
    list_filter = ("ativo",)
    search_fields = ("nome",)
    readonly_fields = ("historico_alteracoes",)
    inlines = [ConteudoInline]

    @admin.display(description="Histórico de alterações")
    def historico_alteracoes(self, obj):
        return renderizar_historico(obj)


@admin.register(ConteudoAR)
class ConteudoARAdmin(admin.ModelAdmin):
    list_display = ("nome", "target", "rotulo")
    search_fields = ("nome", "rotulo", "target__nome")
    readonly_fields = ("historico_alteracoes",)

    @admin.display(description="Histórico de alterações")
    def historico_alteracoes(self, obj):
        return renderizar_historico(obj)
