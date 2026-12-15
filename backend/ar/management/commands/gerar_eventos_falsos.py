import random
from datetime import datetime, time, timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from ar.estatisticas import DIAS
from ar.models import ARTarget, Evento


class Command(BaseCommand):
    help = "Gera eventos falsos dos últimos 30 dias para a tela de estatísticas (só em dev)."

    def add_arguments(self, parser):
        parser.add_argument("--max-por-dia", type=int, default=12, help="Máximo por alvo/dia.")
        parser.add_argument("--seed", type=int, default=None, help="Repete os mesmos números.")
        parser.add_argument("--limpar", action="store_true", help="Apaga os eventos antes.")

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("Só roda em desenvolvimento (DJANGO_DEBUG=1).")
        alvos = list(ARTarget.objects.filter(ativo=True))
        if not alvos:
            raise CommandError("Não há alvos ativos. Rode `make seed` antes.")

        sorteio = random.Random(options["seed"])
        if options["limpar"]:
            Evento.objects.all().delete()

        hoje = timezone.localdate()
        eventos = []
        for passo in range(DIAS):
            dia = hoje - timedelta(days=passo)
            for alvo in alvos:
                for _ in range(sorteio.randint(0, options["max_por_dia"])):
                    # Cada reconhecimento perde o alvo depois, então os dois tipos aparecem.
                    for tipo in (Evento.Tipo.RECONHECIDO, Evento.Tipo.PERDIDO):
                        hora = time(sorteio.randint(8, 21), sorteio.randint(0, 59))
                        momento = timezone.make_aware(datetime.combine(dia, hora))
                        eventos.append(Evento(target=alvo, tipo=tipo, criado_em=momento))
        Evento.objects.bulk_create(eventos)
        self.stdout.write(f"{len(eventos)} eventos falsos criados em {len(alvos)} alvo(s).")
