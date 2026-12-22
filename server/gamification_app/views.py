from django.db import transaction
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from connection_activities_app.views.utils import get_partnership
from django.utils import timezone as tz

from gamification_app.models import (
    ActivityLog,
    ActivityLogRead,
    EquippedSkin,
    OwnedSkin,
    SkinDefinition,
    SkinSlot,
    StardustTransaction,
)
from gamification_app.serializers import (
    ActivityLogSerializer,
    LoadoutSkinSerializer,
    SkinDefinitionSerializer,
)

SLOT_KEYS = [slot.value for slot in SkinSlot]


def _get_loadout_response(partnership):
    """Build the loadout dict: {slot: skin_data | null} for all 4 slots."""
    equipped = (
        EquippedSkin.objects
        .filter(partnership=partnership)
        .select_related('skin')
    )
    equipped_map = {e.slot: e.skin for e in equipped}
    return {
        slot: LoadoutSkinSerializer(equipped_map[slot]).data
        if slot in equipped_map else None
        for slot in SLOT_KEYS
    }


class SkinCatalogView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, partnership_id):
        partnership = get_partnership(request.user, partnership_id)
        if not partnership:
            return Response(
                {'error': 'Partnership not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        skins = SkinDefinition.objects.filter(is_active=True)
        owned_ids = set(
            OwnedSkin.objects
            .filter(partnership=partnership)
            .values_list('skin_id', flat=True)
        )
        equipped_ids = set(
            EquippedSkin.objects
            .filter(partnership=partnership)
            .values_list('skin_id', flat=True)
        )

        context = {
            'owned_skin_ids': owned_ids,
            'equipped_skin_ids': equipped_ids,
        }
        serializer = SkinDefinitionSerializer(skins, many=True, context=context)

        grouped = {slot: [] for slot in SLOT_KEYS}
        for skin_data in serializer.data:
            grouped[skin_data['slot']].append(skin_data)
        return Response(grouped)


class LoadoutView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, partnership_id):
        partnership = get_partnership(request.user, partnership_id)
        if not partnership:
            return Response(
                {'error': 'Partnership not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(_get_loadout_response(partnership))


class PurchaseSkinView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, partnership_id):
        partnership = get_partnership(request.user, partnership_id)
        if not partnership:
            return Response(
                {'error': 'Partnership not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        skin_id = request.data.get('skin_id')
        try:
            skin = SkinDefinition.objects.get(pk=skin_id, is_active=True)
        except (SkinDefinition.DoesNotExist, ValueError, TypeError):
            return Response(
                {'error': 'Skin not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if OwnedSkin.objects.filter(partnership=partnership, skin=skin).exists():
            return Response(
                {'error': 'Already owned.'},
                status=status.HTTP_409_CONFLICT,
            )

        with transaction.atomic():
            stardust = (
                partnership.__class__.objects
                .select_for_update()
                .get(pk=partnership.pk)
                .stardust
            )
            if stardust.total < skin.price:
                return Response(
                    {
                        'error': 'Insufficient stardust.',
                        'balance': stardust.total,
                        'price': skin.price,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            stardust.total -= skin.price
            stardust.save()

            OwnedSkin.objects.create(
                partnership=partnership,
                skin=skin,
                purchased_by=request.user,
            )

            StardustTransaction.objects.create(
                partnership=partnership,
                amount=-skin.price,
                reason='skin_purchase',
                reference_id=skin.pk,
            )

            ActivityLog.objects.create(
                partnership=partnership,
                user=request.user,
                activity_type='skin_purchase',
                description=f'purchased {skin.name}',
                stardust_earned=-skin.price,
            )

        return Response(
            {
                'stardust_balance': stardust.total,
                'owned_skin': SkinDefinitionSerializer(
                    skin,
                    context={
                        'owned_skin_ids': {skin.pk},
                        'equipped_skin_ids': set(),
                    },
                ).data,
            },
            status=status.HTTP_201_CREATED,
        )


class EquipSkinView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, partnership_id):
        partnership = get_partnership(request.user, partnership_id)
        if not partnership:
            return Response(
                {'error': 'Partnership not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        skin_id = request.data.get('skin_id')
        try:
            skin = SkinDefinition.objects.get(pk=skin_id)
        except (SkinDefinition.DoesNotExist, ValueError, TypeError):
            return Response(
                {'error': 'Skin not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if not OwnedSkin.objects.filter(partnership=partnership, skin=skin).exists():
            return Response(
                {'error': 'You must purchase this skin first.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        EquippedSkin.objects.update_or_create(
            partnership=partnership,
            slot=skin.slot,
            defaults={'skin': skin},
        )

        return Response(_get_loadout_response(partnership))


class UnequipSkinView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, partnership_id):
        partnership = get_partnership(request.user, partnership_id)
        if not partnership:
            return Response(
                {'error': 'Partnership not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        slot = request.data.get('slot')
        if slot not in SLOT_KEYS:
            return Response(
                {'error': 'Invalid slot.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        EquippedSkin.objects.filter(
            partnership=partnership, slot=slot,
        ).delete()

        return Response(_get_loadout_response(partnership))


class ActivityLogView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, partnership_id):
        partnership = get_partnership(request.user, partnership_id)
        if not partnership:
            return Response(
                {'error': 'Partnership not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        logs = (
            ActivityLog.objects
            .filter(partnership=partnership)
            .exclude(user=request.user)
            .select_related('user')[:50]
        )
        serializer = ActivityLogSerializer(logs, many=True)

        # Mark as read for the requesting user
        ActivityLogRead.objects.update_or_create(
            partnership=partnership,
            user=request.user,
            defaults={'last_viewed_at': tz.now()},
        )

        return Response(serializer.data)


class ActivityLogUnreadCountView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, partnership_id):
        partnership = get_partnership(request.user, partnership_id)
        if not partnership:
            return Response(
                {'error': 'Partnership not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        read_record = ActivityLogRead.objects.filter(
            partnership=partnership, user=request.user,
        ).first()
        qs = ActivityLog.objects.filter(partnership=partnership).exclude(user=request.user)
        if read_record:
            qs = qs.filter(created_at__gt=read_record.last_viewed_at)
        return Response({'unread_count': qs.count()})
