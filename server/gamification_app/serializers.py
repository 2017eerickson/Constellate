from rest_framework import serializers

from gamification_app.models import ActivityLog, SkinDefinition, SkinSlot


class SkinDefinitionSerializer(serializers.ModelSerializer):
    is_owned = serializers.SerializerMethodField()
    is_equipped = serializers.SerializerMethodField()

    class Meta:
        model = SkinDefinition
        fields = [
            'id', 'slot', 'slug', 'name', 'description',
            'price', 'visual_config', 'sort_order',
            'is_owned', 'is_equipped',
        ]

    def get_is_owned(self, obj):
        owned_ids = self.context.get('owned_skin_ids', set())
        return obj.pk in owned_ids

    def get_is_equipped(self, obj):
        equipped_ids = self.context.get('equipped_skin_ids', set())
        return obj.pk in equipped_ids


class LoadoutSkinSerializer(serializers.ModelSerializer):
    """Slim serializer for skins in the loadout response (no owned/equipped flags)."""

    class Meta:
        model = SkinDefinition
        fields = [
            'id', 'slot', 'slug', 'name', 'description',
            'price', 'visual_config', 'sort_order',
        ]


class ActivityLogSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source='user.first_name', read_only=True)

    class Meta:
        model = ActivityLog
        fields = [
            'id', 'user', 'user_name', 'activity_type',
            'description', 'stardust_earned', 'created_at',
        ]
