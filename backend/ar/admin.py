from django.contrib import admin
from django.forms.widgets import Script

from .models import ARTarget, ConteudoAR


class ConteudoInline(admin.StackedInline):
    model = ConteudoAR
    extra = 0

    class Media:
        js = (Script("/js/calibrar.js", type="module"),)


@admin.register(ARTarget)
class ARTargetAdmin(admin.ModelAdmin):
    list_display = ("target_index", "nome", "ativo")
    list_filter = ("ativo",)
    search_fields = ("nome",)
    inlines = [ConteudoInline]
