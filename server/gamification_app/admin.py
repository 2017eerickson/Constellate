from django.contrib import admin

from gamification_app.models import (
    ActivityLog,
    EquippedSkin,
    OwnedSkin,
    SkinDefinition,
    StardustTransaction,
)


@admin.register(SkinDefinition)
class SkinDefinitionAdmin(admin.ModelAdmin):
    list_display = ['name', 'slot', 'slug', 'price', 'is_active', 'sort_order']
    list_filter = ['slot', 'is_active']
    list_editable = ['price', 'is_active', 'sort_order']
    prepopulated_fields = {'slug': ('name',)}


@admin.register(OwnedSkin)
class OwnedSkinAdmin(admin.ModelAdmin):
    list_display = ['partnership', 'skin', 'purchased_by', 'purchased_at']
    list_filter = ['skin__slot']


@admin.register(EquippedSkin)
class EquippedSkinAdmin(admin.ModelAdmin):
    list_display = ['partnership', 'slot', 'skin', 'equipped_at']
    list_filter = ['slot']


@admin.register(StardustTransaction)
class StardustTransactionAdmin(admin.ModelAdmin):
    list_display = ['partnership', 'amount', 'reason', 'created_at']
    list_filter = ['reason']


@admin.register(ActivityLog)
class ActivityLogAdmin(admin.ModelAdmin):
    list_display = ['partnership', 'user', 'activity_type', 'description', 'stardust_earned', 'created_at']
    list_filter = ['activity_type']
