from django.urls import path

from .views import ConteudoViewSet

urlpatterns = [
    path("conteudos/", ConteudoViewSet.as_view({"get": "list"}), name="conteudo-list"),
    path(
        "conteudos/target/<int:target_index>/",
        ConteudoViewSet.as_view({"get": "retrieve"}),
        name="conteudo-por-target",
    ),
]
