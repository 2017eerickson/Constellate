from rest_framework import serializers

from pet_app.models import Pet
from pet_app.pet_options import (
    ACCESSORIES,
    EYES,
    FUR,
    PRICES,
    get_defaults,
    get_price_key,
    is_default_item,
    is_valid_eyes,
    is_valid_fur,
    is_valid_head_accessory,
    is_valid_neck_accessory,
)


class PetSerializer(serializers.ModelSerializer):
    status = serializers.CharField(read_only=True)

    class Meta:
        model = Pet
        fields = [
            'id', 'partnership', 'species', 'name',
            'fur', 'eyes', 'head_accessory', 'neck_accessory',
            'status', 'last_fed_at', 'last_played_at', 'last_petted_at',
            'created_at', 'updated_at',
        ]
        read_only_fields = [
            'id', 'partnership', 'species', 'status',
            'last_fed_at', 'last_played_at', 'last_petted_at',
            'created_at', 'updated_at',
        ]

    def validate(self, data):
        pet = self.instance
        species = pet.species

        if 'fur' in data and not is_valid_fur(species, data['fur']):
            raise serializers.ValidationError({'fur': f'Invalid fur for {species}.'})

        if 'eyes' in data and not is_valid_eyes(data['eyes']):
            raise serializers.ValidationError({'eyes': 'Invalid eye color.'})

        if 'head_accessory' in data:
            val = data['head_accessory']
            if val is not None and not is_valid_head_accessory(val):
                raise serializers.ValidationError({'head_accessory': 'Invalid head accessory.'})

        if 'neck_accessory' in data:
            val = data['neck_accessory']
            if val is not None and not is_valid_neck_accessory(val):
                raise serializers.ValidationError({'neck_accessory': 'Invalid neck accessory.'})

        # Check ownership of non-default items
        partnership = pet.partnership
        owned_ids = set(
            partnership.owned_pet_items
            .values_list('item_type', 'item_id')
        )

        for field, item_type in [
            ('fur', 'fur'), ('eyes', 'eyes'),
            ('head_accessory', 'head_accessory'),
            ('neck_accessory', 'neck_accessory'),
        ]:
            if field not in data:
                continue
            val = data[field]
            if val is None:
                continue
            if is_default_item(species, item_type, val):
                continue
            if (item_type, val) not in owned_ids:
                raise serializers.ValidationError(
                    {field: 'You must purchase this item first.'}
                )

        return data


class PetCreateSerializer(serializers.Serializer):
    species = serializers.ChoiceField(choices=['cat', 'dog'])
    name = serializers.CharField(max_length=40, required=False, default='')

    def create(self, validated_data):
        partnership = self.context['partnership']
        species = validated_data['species']
        defaults = get_defaults(species)
        return Pet.objects.create(
            partnership=partnership,
            species=species,
            name=validated_data.get('name', ''),
            fur=defaults['fur'],
            eyes=defaults['eyes'],
        )


class PetInteractionSerializer(serializers.Serializer):
    type = serializers.ChoiceField(choices=['feed', 'play', 'pet'])


class PetCatalogItemSerializer(serializers.Serializer):
    id = serializers.CharField()
    label = serializers.CharField()
    item_type = serializers.CharField()
    price = serializers.IntegerField()
    is_owned = serializers.BooleanField()
    colors = serializers.DictField(required=False)
