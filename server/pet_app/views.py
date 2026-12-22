from datetime import timedelta

from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from connection_activities_app.views.utils import get_partnership
from gamification_app.models import ActivityLog, StardustTransaction
from pet_app.models import OwnedPetItem, Pet
from pet_app.pet_options import (
    ACCESSORIES,
    EYES,
    FUR,
    PRICES,
    get_price,
    get_price_key,
    is_default_item,
)
from pet_app.serializers import (
    PetCreateSerializer,
    PetInteractionSerializer,
    PetSerializer,
)


INTERACTION_FIELD_MAP = {
    'feed': 'last_fed_at',
    'play': 'last_played_at',
    'pet': 'last_petted_at',
}

PET_INTERACTION_STARDUST_REWARD = 5
PET_INTERACTION_COOLDOWN = timedelta(hours=4)


class PetView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, partnership_id):
        partnership = get_partnership(request.user, partnership_id)
        if not partnership:
            return Response(
                {'error': 'Partnership not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        try:
            pet = partnership.pet
        except Pet.DoesNotExist:
            return Response(
                {'error': 'No pet found for this partnership.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(PetSerializer(pet).data)

    def post(self, request, partnership_id):
        partnership = get_partnership(request.user, partnership_id)
        if not partnership:
            return Response(
                {'error': 'Partnership not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        if Pet.objects.filter(partnership=partnership).exists():
            return Response(
                {'error': 'This partnership already has a pet.'},
                status=status.HTTP_409_CONFLICT,
            )
        serializer = PetCreateSerializer(
            data=request.data,
            context={'partnership': partnership},
        )
        serializer.is_valid(raise_exception=True)
        pet = serializer.save()
        return Response(PetSerializer(pet).data, status=status.HTTP_201_CREATED)

    def patch(self, request, partnership_id):
        partnership = get_partnership(request.user, partnership_id)
        if not partnership:
            return Response(
                {'error': 'Partnership not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        try:
            pet = partnership.pet
        except Pet.DoesNotExist:
            return Response(
                {'error': 'No pet found for this partnership.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        serializer = PetSerializer(pet, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class PetInteractionView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, partnership_id):
        partnership = get_partnership(request.user, partnership_id)
        if not partnership:
            return Response(
                {'error': 'Partnership not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        try:
            pet = partnership.pet
        except Pet.DoesNotExist:
            return Response(
                {'error': 'No pet found for this partnership.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = PetInteractionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        field = INTERACTION_FIELD_MAP[serializer.validated_data['type']]
        last_interaction = getattr(pet, field)
        if last_interaction and (timezone.now() - last_interaction) < PET_INTERACTION_COOLDOWN:
            remaining = PET_INTERACTION_COOLDOWN - (timezone.now() - last_interaction)
            return Response(
                {
                    'error': 'Cooldown active.',
                    'remaining_seconds': int(remaining.total_seconds()),
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        setattr(pet, field, timezone.now())
        pet.save(update_fields=[field, 'updated_at'])

        stardust = partnership.stardust
        stardust.total += PET_INTERACTION_STARDUST_REWARD
        stardust.save()

        interaction_type = serializer.validated_data['type']
        verb = {'feed': 'fed', 'play': 'played with', 'pet': 'petted'}[interaction_type]
        ActivityLog.objects.create(
            partnership=partnership,
            user=request.user,
            activity_type='pet_interaction',
            description=f'{verb} the pet',
            stardust_earned=PET_INTERACTION_STARDUST_REWARD,
        )

        return Response({
            'pet': PetSerializer(pet).data,
            'stardust_earned': PET_INTERACTION_STARDUST_REWARD,
            'stardust_balance': stardust.total,
        })


class PetInteractionCooldownView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, partnership_id):
        partnership = get_partnership(request.user, partnership_id)
        if not partnership:
            return Response(
                {'error': 'Partnership not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        try:
            pet = partnership.pet
        except Pet.DoesNotExist:
            return Response(
                {'error': 'No pet found for this partnership.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        now = timezone.now()
        cooldowns = {}
        for interaction_type, field in INTERACTION_FIELD_MAP.items():
            last = getattr(pet, field)
            remaining = 0
            if last:
                elapsed = now - last
                if elapsed < PET_INTERACTION_COOLDOWN:
                    remaining = int((PET_INTERACTION_COOLDOWN - elapsed).total_seconds())
            cooldowns[interaction_type] = remaining

        return Response(cooldowns)


class PetCatalogView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, partnership_id):
        partnership = get_partnership(request.user, partnership_id)
        if not partnership:
            return Response(
                {'error': 'Partnership not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        try:
            pet = partnership.pet
        except Pet.DoesNotExist:
            return Response(
                {'error': 'No pet found for this partnership.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        owned_set = set(
            partnership.owned_pet_items.values_list('item_type', 'item_id')
        )
        species = pet.species
        catalog = {'fur': [], 'eyes': [], 'head_accessory': [], 'neck_accessory': []}

        for fur_id, fur_data in FUR.get(species, {}).items():
            is_free = is_default_item(species, 'fur', fur_id)
            catalog['fur'].append({
                'id': fur_id,
                'label': fur_data['label'],
                'item_type': 'fur',
                'price': 0 if is_free else get_price('fur', fur_id, species),
                'is_owned': is_free or ('fur', fur_id) in owned_set,
                'colors': {k: v for k, v in fur_data.items() if k != 'label'},
            })

        for eye_id, eye_data in EYES.items():
            is_free = is_default_item(species, 'eyes', eye_id)
            catalog['eyes'].append({
                'id': eye_id,
                'label': eye_data['label'],
                'item_type': 'eyes',
                'price': 0 if is_free else get_price('eyes', eye_id),
                'is_owned': is_free or ('eyes', eye_id) in owned_set,
                'colors': {'iris': eye_data['iris']},
            })

        for acc_id, acc_data in ACCESSORIES.items():
            slot = acc_data['slot']
            item_type = f'{slot}_accessory'
            catalog[item_type].append({
                'id': acc_id,
                'label': acc_data['label'],
                'item_type': item_type,
                'price': get_price(slot, acc_id),
                'is_owned': (item_type, acc_id) in owned_set,
            })

        return Response(catalog)


class PetPurchaseView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, partnership_id):
        partnership = get_partnership(request.user, partnership_id)
        if not partnership:
            return Response(
                {'error': 'Partnership not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        item_type = request.data.get('item_type')
        item_id = request.data.get('item_id')

        if item_type not in ('fur', 'eyes', 'head_accessory', 'neck_accessory'):
            return Response(
                {'error': 'Invalid item_type.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not item_id:
            return Response(
                {'error': 'item_id is required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            pet = partnership.pet
        except Pet.DoesNotExist:
            return Response(
                {'error': 'No pet found for this partnership.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        species = pet.species
        if is_default_item(species, item_type, item_id):
            return Response(
                {'error': 'This item is free by default.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if OwnedPetItem.objects.filter(
            partnership=partnership, item_type=item_type, item_id=item_id,
        ).exists():
            return Response(
                {'error': 'Already owned.'},
                status=status.HTTP_409_CONFLICT,
            )

        slot = item_type.replace('_accessory', '') if '_accessory' in item_type else item_type
        price = get_price(slot, item_id, species)
        if price <= 0:
            return Response(
                {'error': 'Item not found in catalog.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        with transaction.atomic():
            stardust = (
                partnership.__class__.objects
                .select_for_update()
                .get(pk=partnership.pk)
                .stardust
            )
            if stardust.total < price:
                return Response(
                    {
                        'error': 'Insufficient stardust.',
                        'balance': stardust.total,
                        'price': price,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            stardust.total -= price
            stardust.save()

            OwnedPetItem.objects.create(
                partnership=partnership,
                item_type=item_type,
                item_id=item_id,
                purchased_by=request.user,
            )

            StardustTransaction.objects.create(
                partnership=partnership,
                amount=-price,
                reason='pet_item_purchase',
                reference_id=pet.pk,
            )

            ActivityLog.objects.create(
                partnership=partnership,
                user=request.user,
                activity_type='pet_item_purchase',
                description='purchased a pet item',
                stardust_earned=-price,
            )

        return Response(
            {
                'stardust_balance': stardust.total,
                'item_type': item_type,
                'item_id': item_id,
            },
            status=status.HTTP_201_CREATED,
        )
