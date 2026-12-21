from django.urls import path

from pet_app.views import (
    PetCatalogView,
    PetInteractionCooldownView,
    PetInteractionView,
    PetPurchaseView,
    PetView,
)

urlpatterns = [
    path('<int:partnership_id>/', PetView.as_view(), name='pet-detail'),
    path('<int:partnership_id>/interact/', PetInteractionView.as_view(), name='pet-interact'),
    path('<int:partnership_id>/interact/cooldown/', PetInteractionCooldownView.as_view(), name='pet-interact-cooldown'),
    path('<int:partnership_id>/catalog/', PetCatalogView.as_view(), name='pet-catalog'),
    path('<int:partnership_id>/purchase/', PetPurchaseView.as_view(), name='pet-purchase'),
]
