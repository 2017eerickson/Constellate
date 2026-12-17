from rest_framework import serializers

from .models import CalendarVisibility, EventInvite


class ConnectCalendarSerializer(serializers.Serializer):
    server_auth_code = serializers.CharField(required=True)


class CalendarVisibilitySerializer(serializers.ModelSerializer):
    class Meta:
        model = CalendarVisibility
        fields = ['google_calendar_id', 'calendar_summary', 'is_shared']


class UpdateCalendarVisibilitySerializer(serializers.Serializer):
    calendar_id = serializers.CharField(required=True)
    is_shared = serializers.BooleanField(required=True)


class CalendarEventSerializer(serializers.Serializer):
    id = serializers.CharField()
    title = serializers.CharField()
    start = serializers.CharField()
    end = serializers.CharField()
    is_all_day = serializers.BooleanField()
    calendar_name = serializers.CharField()


class PartnerEventsSerializer(serializers.Serializer):
    partner_id = serializers.IntegerField()
    partner_name = serializers.CharField()
    color = serializers.CharField()
    events = CalendarEventSerializer(many=True)


class EventInviteSerializer(serializers.ModelSerializer):
    sender_name = serializers.CharField(source='sender.first_name', read_only=True)
    recipient_name = serializers.CharField(source='recipient.first_name', read_only=True)
    other_recipients = serializers.SerializerMethodField()

    class Meta:
        model = EventInvite
        fields = [
            'id', 'sender', 'sender_name', 'recipient', 'recipient_name',
            'partnership', 'title', 'description', 'start_time', 'end_time',
            'status', 'created_at', 'other_recipients',
        ]
        read_only_fields = ['id', 'sender', 'sender_name', 'recipient_name', 'status', 'created_at']

    def get_other_recipients(self, obj):
        siblings = EventInvite.objects.filter(
            sender=obj.sender,
            title=obj.title,
            start_time=obj.start_time,
            end_time=obj.end_time,
        ).exclude(pk=obj.pk).select_related('recipient')
        return [invite.recipient.first_name for invite in siblings]


class CreateInviteSerializer(serializers.Serializer):
    partnership_ids = serializers.ListField(child=serializers.IntegerField(), min_length=1)
    title = serializers.CharField(max_length=255)
    description = serializers.CharField(required=False, default='', allow_blank=True)
    start_time = serializers.DateTimeField()
    end_time = serializers.DateTimeField()


class RespondInviteSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=['accepted', 'declined'])
