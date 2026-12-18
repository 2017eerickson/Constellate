from django.contrib import admin

from pet_app.models import OwnedPetItem, Pet


@admin.register(Pet)
class PetAdmin(admin.ModelAdmin):
    list_display = ('id', 'partnership', 'species', 'name', 'status', 'created_at')
    list_filter = ('species',)
    readonly_fields = ('created_at', 'updated_at')


@admin.register(OwnedPetItem)
class OwnedPetItemAdmin(admin.ModelAdmin):
    list_display = ('id', 'partnership', 'item_type', 'item_id', 'purchased_by')
