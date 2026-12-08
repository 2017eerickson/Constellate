from django.urls import path

from gamification_app.views import (
    EquipSkinView,
    LoadoutView,
    PurchaseSkinView,
    SkinCatalogView,
    UnequipSkinView,
)

urlpatterns = [
    path('<int:partnership_id>/catalog/', SkinCatalogView.as_view(), name='skin-catalog'),
    path('<int:partnership_id>/loadout/', LoadoutView.as_view(), name='skin-loadout'),
    path('<int:partnership_id>/purchase/', PurchaseSkinView.as_view(), name='skin-purchase'),
    path('<int:partnership_id>/equip/', EquipSkinView.as_view(), name='skin-equip'),
    path('<int:partnership_id>/unequip/', UnequipSkinView.as_view(), name='skin-unequip'),
]
