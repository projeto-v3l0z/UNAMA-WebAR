from rest_framework import mixins, viewsets

from .models import ConteudoAR
from .serializers import ConteudoSerializer


class ConteudoViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """Conteúdos AR ativos. Público e só leitura; quem escreve é o admin do Django."""

    serializer_class = ConteudoSerializer
    pagination_class = None
    lookup_field = "target__target_index"
    lookup_url_kwarg = "target_index"
    lookup_value_regex = r"\d+"

    def get_queryset(self):
        return ConteudoAR.objects.select_related("target").filter(target__ativo=True)
