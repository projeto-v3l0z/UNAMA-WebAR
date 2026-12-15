from rest_framework import generics, mixins, status, viewsets
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from .models import ConteudoAR
from .serializers import ConteudoSerializer, EventoSerializer


class ConteudoViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """Conteúdos AR ativos. Público e só leitura; quem escreve é o admin do Django."""

    serializer_class = ConteudoSerializer
    pagination_class = None
    lookup_field = "target__target_index"
    lookup_url_kwarg = "target_index"
    lookup_value_regex = r"\d+"

    def get_queryset(self):
        return ConteudoAR.objects.select_related("target").filter(target__ativo=True)


class EventoThrottle(AnonRateThrottle):
    """Limite de envio por IP (contrato: 60 por minuto, depois 429)."""

    scope = "eventos"
    rate = "60/min"


class EventoCreateView(generics.CreateAPIView):
    """Registra um evento de uso (alvo reconhecido, vídeo iniciado...). Público, só escrita."""

    serializer_class = EventoSerializer
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [EventoThrottle]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({}, status=status.HTTP_201_CREATED)
