import csv

from django.contrib import admin
from django.core.exceptions import PermissionDenied
from django.http import HttpResponse
from django.template.response import TemplateResponse
from django.urls import path

from .estatisticas import DIAS, reconhecimentos_30_dias
from .models import ARTarget, ConteudoAR, Evento


class ConteudoInline(admin.StackedInline):
    model = ConteudoAR
    extra = 0


@admin.register(ARTarget)
class ARTargetAdmin(admin.ModelAdmin):
    list_display = ("target_index", "nome", "ativo")
    list_filter = ("ativo",)
    search_fields = ("nome",)
    inlines = [ConteudoInline]


@admin.register(Evento)
class EventoAdmin(admin.ModelAdmin):
    """Eventos de uso: só leitura. A tela de estatísticas e o CSV saem daqui."""

    list_display = ("criado_em", "target", "tipo")
    list_filter = ("tipo", "target")
    list_select_related = ("target",)
    date_hierarchy = "criado_em"
    change_list_template = "admin/ar/evento/change_list.html"

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def get_urls(self):
        # As rotas próprias vêm antes das padrão, senão "estatisticas/" viraria um object_id.
        proprias = [
            path(
                "estatisticas/",
                self.admin_site.admin_view(self.estatisticas_view),
                name="ar_evento_estatisticas",
            ),
            path(
                "estatisticas/csv/",
                self.admin_site.admin_view(self.estatisticas_csv_view),
                name="ar_evento_estatisticas_csv",
            ),
        ]
        return proprias + super().get_urls()

    def estatisticas_view(self, request):
        if not self.has_view_permission(request):
            raise PermissionDenied
        contexto = {
            **self.admin_site.each_context(request),
            "title": f"Reconhecimentos dos últimos {DIAS} dias",
            "opts": self.model._meta,
            **reconhecimentos_30_dias(),
        }
        return TemplateResponse(request, "admin/ar/evento/estatisticas.html", contexto)

    def estatisticas_csv_view(self, request):
        if not self.has_view_permission(request):
            raise PermissionDenied
        dados = reconhecimentos_30_dias()
        resposta = HttpResponse(content_type="text/csv; charset=utf-8")
        resposta["Content-Disposition"] = f'attachment; filename="reconhecimentos-{DIAS}-dias.csv"'
        resposta.write("\ufeff")  # BOM: o Excel abre com os acentos certos
        escritor = csv.writer(resposta, delimiter=";")  # ";" é o que o Excel em português espera
        escritor.writerow(["data", "target_index", "alvo", "reconhecimentos"])
        for linha in reversed(dados["linhas"]):  # do dia mais antigo ao mais novo
            for alvo, total in zip(dados["alvos"], linha["contagens"], strict=True):
                escritor.writerow([linha["dia"].isoformat(), alvo.target_index, alvo.nome, total])
        return resposta
