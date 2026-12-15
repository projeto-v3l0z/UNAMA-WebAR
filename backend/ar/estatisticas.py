"""Números da tela de estatísticas do admin (reconhecimentos por alvo e por dia)."""

from datetime import timedelta

from django.db.models import Count
from django.db.models.functions import TruncDate
from django.utils import timezone

from .models import ARTarget, Evento

DIAS = 30


def reconhecimentos_30_dias(hoje=None):
    """Reconhecimentos dos últimos 30 dias (contando hoje), por dia e por alvo.

    Devolve `alvos` (colunas), `linhas` (um dia por linha, do mais novo ao mais antigo, com
    `contagens` na mesma ordem de `alvos`), `totais` por alvo e `total_geral`. Só conta o tipo
    `reconhecido`; os outros eventos ficam de fora.
    """
    hoje = hoje or timezone.localdate()
    inicio = hoje - timedelta(days=DIAS - 1)
    alvos = list(ARTarget.objects.order_by("target_index"))

    consulta = (
        Evento.objects.filter(tipo=Evento.Tipo.RECONHECIDO)
        .annotate(dia=TruncDate("criado_em"))
        .filter(dia__gte=inicio, dia__lte=hoje)
        .values("dia", "target_id")
        .annotate(total=Count("id"))
        .order_by()  # sem isso o ordering do Meta entraria no GROUP BY
    )
    por_dia_e_alvo = {(linha["dia"], linha["target_id"]): linha["total"] for linha in consulta}

    linhas = []
    for passo in range(DIAS):
        dia = hoje - timedelta(days=passo)
        contagens = [por_dia_e_alvo.get((dia, alvo.id), 0) for alvo in alvos]
        linhas.append({"dia": dia, "contagens": contagens, "total": sum(contagens)})

    totais = [sum(linha["contagens"][i] for linha in linhas) for i in range(len(alvos))]
    return {
        "alvos": alvos,
        "linhas": linhas,
        "totais": totais,
        "total_geral": sum(totais),
        "inicio": inicio,
        "fim": hoje,
    }
