from django.contrib import admin

from .models import ARTarget, ConteudoAR


class ConteudoInline(admin.StackedInline):
    model = ConteudoAR
    extra = 0


@admin.register(ARTarget)
class ARTargetAdmin(admin.ModelAdmin):
    list_display = ("target_index", "nome", "ativo")
    list_filter = ("ativo",)
    search_fields = ("nome",)
    inlines = [ConteudoInline]
