import logging
from datetime import datetime, timedelta, timezone

logger = logging.getLogger(__name__)

from django.db import models, transaction
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from relationship_app.models import Partnership, PartnershipStatus

from django.core.cache import cache as django_cache

from .google_client import (
    CalendarConnectionError,
    create_event,
    delete_event,
    exchange_auth_code,
    get_calendar_service,
    get_events,
    list_user_calendars,
)
from .models import CalendarVisibility, EventInvite, GoogleCalendarConnection, InviteStatus
from .serializers import (
    CalendarVisibilitySerializer,
    ConnectCalendarSerializer,
    CreateInviteSerializer,
    EventInviteSerializer,
    PartnerEventsSerializer,
    RespondInviteSerializer,
    UpdateCalendarVisibilitySerializer,
)

# Deterministic partner colors for calendar events
PARTNER_COLORS = [
    '#7c4dff', '#ff6b6b', '#4fc3f7', '#81c784',
    '#ffb74d', '#f06292', '#ce93d8', '#4dd0e1',
]


def _get_active_partnerships(user):
    """Get all active (non-pending, non-soulmate) partnerships for a user."""
    return Partnership.objects.filter(
        models.Q(initiator=user) | models.Q(partner=user),
        status__in=[PartnershipStatus.ACTIVE, PartnershipStatus.PAUSED],
    ).exclude(
        initiator=user, partner=user,  # exclude soulmate
    )


def _get_partner_user(partnership, user):
    """Get the other user in a partnership."""
    return partnership.partner if partnership.initiator == user else partnership.initiator


class ConnectCalendarView(APIView):
    """
    SUMMARY:        Exchange a Google serverAuthCode for tokens and store them.
    ENDPOINT:       POST /api/v1/calendar/connect/
    AUTHENTICATION: Bearer <access_token>
    REQUEST BODY:   { "server_auth_code": str }
    RETURN VALUE:   { "connected": true, "calendars": [...] }
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ConnectCalendarSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            tokens = exchange_auth_code(serializer.validated_data['server_auth_code'])
        except CalendarConnectionError as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        google_sub = tokens.get('google_sub')
        google_email = tokens.get('google_email')

        if not google_sub:
            return Response(
                {'error': 'Could not identify the Google account. Please try again.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Prevent two Constellate users from connecting the same Google account
        # Check by google_sub (populated for post-migration connections)
        conflict = GoogleCalendarConnection.objects.filter(
            google_sub=google_sub,
        ).exclude(user=request.user).exists()

        # Also check by primary calendar ID (handles pre-migration connections
        # where google_sub is null — the primary calendar ID is always the email)
        if not conflict and google_email:
            conflict = CalendarVisibility.objects.filter(
                google_calendar_id=google_email,
            ).exclude(user=request.user).exists()

        if conflict:
            return Response(
                {
                    'error': 'This Google account is already connected to another Constellate account.',
                    'code': 'calendar_already_connected',
                },
                status=status.HTTP_409_CONFLICT,
            )

        expiry = datetime.now(timezone.utc) + timedelta(seconds=tokens['expires_in'])

        connection, _ = GoogleCalendarConnection.objects.update_or_create(
            user=request.user,
            defaults={
                'google_refresh_token': tokens['refresh_token'],
                'google_access_token': tokens['access_token'],
                'access_token_expiry': expiry,
                'is_connected': True,
                'google_sub': google_sub,
                'google_email': google_email,
            },
        )

        # Fetch user's calendars and create visibility entries
        try:
            calendars = list_user_calendars(request.user)
        except CalendarConnectionError:
            calendars = []

        for cal in calendars:
            CalendarVisibility.objects.get_or_create(
                user=request.user,
                google_calendar_id=cal['id'],
                defaults={
                    'calendar_summary': cal['summary'],
                    'is_shared': cal.get('primary', False),  # share primary by default
                },
            )

        visibilities = CalendarVisibility.objects.filter(user=request.user)

        return Response({
            'connected': True,
            'calendars': CalendarVisibilitySerializer(visibilities, many=True).data,
        })


class DisconnectCalendarView(APIView):
    """
    SUMMARY:        Disconnect the user's Google Calendar.
    ENDPOINT:       POST /api/v1/calendar/disconnect/
    AUTHENTICATION: Bearer <access_token>
    RETURN VALUE:   { "connected": false }
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        GoogleCalendarConnection.objects.filter(user=request.user).delete()
        CalendarVisibility.objects.filter(user=request.user).delete()
        return Response({'connected': False})


class CalendarStatusView(APIView):
    """
    SUMMARY:        Check if the user has connected their Google Calendar.
    ENDPOINT:       GET /api/v1/calendar/status/
    AUTHENTICATION: Bearer <access_token>
    RETURN VALUE:   { "connected": bool }
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        connection = GoogleCalendarConnection.objects.filter(
            user=request.user, is_connected=True,
        ).first()
        if not connection:
            return Response({'connected': False, 'email': None})

        email = None
        try:
            service = get_calendar_service(request.user)
            primary = service.calendars().get(calendarId='primary').execute()
            email = primary.get('id')
        except Exception:
            pass

        return Response({'connected': True, 'email': email})


class MyCalendarsView(APIView):
    """
    SUMMARY:        List or update which Google calendars are shared.
    ENDPOINT:       GET/PATCH /api/v1/calendar/my-calendars/
    AUTHENTICATION: Bearer <access_token>

    GET RETURN VALUE:  [{ "google_calendar_id", "calendar_summary", "is_shared" }, ...]
    PATCH REQUEST BODY: { "calendar_id": str, "is_shared": bool }
    PATCH RETURN VALUE: { "google_calendar_id", "calendar_summary", "is_shared" }
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Sync calendar list from Google in case new ones were added
        try:
            calendars = list_user_calendars(request.user)
            for cal in calendars:
                CalendarVisibility.objects.get_or_create(
                    user=request.user,
                    google_calendar_id=cal['id'],
                    defaults={
                        'calendar_summary': cal['summary'],
                        'is_shared': False,
                    },
                )
        except CalendarConnectionError:
            pass

        visibilities = CalendarVisibility.objects.filter(user=request.user)
        return Response(CalendarVisibilitySerializer(visibilities, many=True).data)

    def patch(self, request):
        serializer = UpdateCalendarVisibilitySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            visibility = CalendarVisibility.objects.get(
                user=request.user,
                google_calendar_id=serializer.validated_data['calendar_id'],
            )
        except CalendarVisibility.DoesNotExist:
            return Response(
                {'error': 'Calendar not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        visibility.is_shared = serializer.validated_data['is_shared']
        visibility.save(update_fields=['is_shared'])

        return Response(CalendarVisibilitySerializer(visibility).data)


class SharedEventsView(APIView):
    """
    SUMMARY:        Get merged calendar events for the user and their partners.
    ENDPOINT:       GET /api/v1/calendar/events/
    AUTHENTICATION: Bearer <access_token>
    QUERY PARAMS:
        start (required) — ISO date, e.g. 2026-12-01
        end   (required) — ISO date, e.g. 2026-12-07
    RETURN VALUE:
        [{ "partner_id", "partner_name", "color", "events": [...] }, ...]
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        start = request.query_params.get('start')
        end = request.query_params.get('end')

        if not start or not end:
            return Response(
                {'error': 'start and end query params are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        time_min = f'{start}T00:00:00Z'
        time_max = f'{end}T23:59:59Z'

        result = []
        partnerships = _get_active_partnerships(request.user)

        # Collect all users to fetch events for (self + partners)
        users_to_fetch = []

        # Add self
        users_to_fetch.append({
            'user': request.user,
            'partner_id': request.user.id,
            'partner_name': 'You',
        })

        # Add partners
        for partnership in partnerships:
            partner = _get_partner_user(partnership, request.user)
            users_to_fetch.append({
                'user': partner,
                'partner_id': partner.id,
                'partner_name': partner.first_name,
            })

        for idx, entry in enumerate(users_to_fetch):
            target_user = entry['user']
            color = PARTNER_COLORS[idx % len(PARTNER_COLORS)]

            # Get this user's shared calendar IDs
            shared_cal_ids = list(
                CalendarVisibility.objects.filter(
                    user=target_user, is_shared=True,
                ).values_list('google_calendar_id', flat=True)
            )

            if not shared_cal_ids:
                result.append({
                    'partner_id': entry['partner_id'],
                    'partner_name': entry['partner_name'],
                    'color': color,
                    'events': [],
                })
                continue

            try:
                events = get_events(target_user, shared_cal_ids, time_min, time_max)
            except CalendarConnectionError:
                events = []

            result.append({
                'partner_id': entry['partner_id'],
                'partner_name': entry['partner_name'],
                'color': color,
                'events': events,
            })

        serializer = PartnerEventsSerializer(result, many=True)
        return Response(serializer.data)


class EventInviteListCreateView(APIView):
    """
    SUMMARY:        List received invites or send a new event invite.
    ENDPOINT:       GET/POST /api/v1/calendar/invites/
    AUTHENTICATION: Bearer <access_token>

    GET RETURN VALUE:  [EventInvite, ...]
    POST REQUEST BODY: { "partnership_id", "title", "description", "start_time", "end_time" }
    POST RETURN VALUE: EventInvite
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        filter_type = request.query_params.get('type', 'received')

        if filter_type == 'sent':
            invites = EventInvite.objects.filter(
                sender=request.user,
            ).select_related('sender', 'recipient').order_by('-created_at')
        elif filter_type == 'accepted':
            invites = EventInvite.objects.filter(
                recipient=request.user,
                status=InviteStatus.ACCEPTED,
            ).select_related('sender', 'recipient').order_by('-created_at')
        else:
            invites = EventInvite.objects.filter(
                recipient=request.user,
                status=InviteStatus.PENDING,
            ).select_related('sender', 'recipient').order_by('-created_at')

        return Response(EventInviteSerializer(invites, many=True).data)

    def post(self, request):
        serializer = CreateInviteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        partnership_ids = serializer.validated_data['partnership_ids']

        partnerships = Partnership.objects.filter(
            models.Q(initiator=request.user) | models.Q(partner=request.user),
            pk__in=partnership_ids,
        )

        found_ids = set(partnerships.values_list('pk', flat=True))
        missing = set(partnership_ids) - found_ids
        if missing:
            return Response(
                {'error': f'Partnerships not found: {sorted(missing)}'},
                status=status.HTTP_404_NOT_FOUND,
            )

        for partnership in partnerships:
            if partnership.status == PartnershipStatus.PENDING:
                return Response(
                    {'error': 'Cannot send invites to a pending partnership.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        # Check sender has calendar connected
        if not GoogleCalendarConnection.objects.filter(user=request.user, is_connected=True).exists():
            return Response(
                {'error': 'You need to connect your calendar before sending invites.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Check all recipients have calendars connected
        for partnership in partnerships:
            recipient = _get_partner_user(partnership, request.user)
            if not GoogleCalendarConnection.objects.filter(user=recipient, is_connected=True).exists():
                return Response(
                    {'error': f"{recipient.first_name}'s calendar is not connected."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        invites = []
        with transaction.atomic():
            for partnership in partnerships:
                recipient = _get_partner_user(partnership, request.user)
                invite = EventInvite.objects.create(
                    sender=request.user,
                    recipient=recipient,
                    partnership=partnership,
                    title=serializer.validated_data['title'],
                    description=serializer.validated_data['description'],
                    start_time=serializer.validated_data['start_time'],
                    end_time=serializer.validated_data['end_time'],
                )
                invites.append(invite)

        # Add event to sender's calendar only (no attendees — recipients get it when they accept)
        sender_has_calendar = GoogleCalendarConnection.objects.filter(
            user=request.user, is_connected=True,
        ).exists()
        logger.warning(f"[SEND] user={request.user.email}, has_calendar={sender_has_calendar}")
        if sender_has_calendar:
            try:
                first = invites[0]
                create_event(
                    user=request.user,
                    event_data={
                        'title': first.title,
                        'description': first.description,
                        'start_time': first.start_time.isoformat(),
                        'end_time': first.end_time.isoformat(),
                    },
                )
                logger.warning(f"[SEND] Event created for {request.user.email}")
            except CalendarConnectionError as e:
                logger.warning(f"[SEND] CalendarConnectionError: {e}")
            except Exception as e:
                logger.warning(f"[SEND] Error: {e}")

        return Response(
            EventInviteSerializer(invites, many=True).data,
            status=status.HTTP_201_CREATED,
        )


class RespondInviteView(APIView):
    """
    SUMMARY:        Accept or decline an event invite.
    ENDPOINT:       PATCH /api/v1/calendar/invites/<pk>/
    AUTHENTICATION: Bearer <access_token>
    REQUEST BODY:   { "status": "accepted" | "declined" }
    RETURN VALUE:   EventInvite
    """
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        try:
            invite = EventInvite.objects.select_related(
                'sender', 'recipient',
            ).get(pk=pk, recipient=request.user, status=InviteStatus.PENDING)
        except EventInvite.DoesNotExist:
            return Response(
                {'error': 'Invite not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = RespondInviteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        new_status = serializer.validated_data['status']
        invite.status = new_status
        invite.save(update_fields=['status'])

        if new_status == InviteStatus.ACCEPTED:
            has_calendar = GoogleCalendarConnection.objects.filter(
                user=request.user, is_connected=True,
            ).exists()
            logger.warning(f"[ACCEPT] user={request.user.email}, has_calendar={has_calendar}")
            if has_calendar:
                try:
                    create_event(
                        user=request.user,
                        event_data={
                            'title': invite.title,
                            'description': invite.description,
                            'start_time': invite.start_time.isoformat(),
                            'end_time': invite.end_time.isoformat(),
                        },
                    )
                    logger.warning(f"[ACCEPT] Event created for {request.user.email}")
                except CalendarConnectionError as e:
                    logger.warning(f"[ACCEPT] CalendarConnectionError: {e}")
                except Exception as e:
                    logger.warning(f"[ACCEPT] Error: {e}")
            django_cache.clear()

        return Response(EventInviteSerializer(invite).data)


class DeleteEventView(APIView):
    """
    SUMMARY:        Delete an event from the user's Google Calendar.
    ENDPOINT:       DELETE /api/v1/calendar/events/<calendar_id>/<event_id>/
    AUTHENTICATION: Bearer <access_token>
    """
    permission_classes = [IsAuthenticated]

    def delete(self, request, calendar_id, event_id):
        try:
            delete_event(request.user, calendar_id, event_id)
        except CalendarConnectionError as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except Exception as e:
            import traceback
            traceback.print_exc()
            return Response(
                {'error': f'Failed to delete event: {e}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        django_cache.clear()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ClearInviteHistoryView(APIView):
    """
    SUMMARY:        Clear sent or accepted invite history.
    ENDPOINT:       DELETE /api/v1/calendar/invites/history/?type=sent|accepted
    AUTHENTICATION: Bearer <access_token>
    """
    permission_classes = [IsAuthenticated]

    def delete(self, request):
        history_type = request.query_params.get('type')

        if history_type == 'sent':
            EventInvite.objects.filter(sender=request.user).exclude(
                status=InviteStatus.PENDING,
            ).delete()
        elif history_type == 'accepted':
            EventInvite.objects.filter(
                recipient=request.user,
                status=InviteStatus.ACCEPTED,
            ).delete()
        else:
            return Response(
                {'error': 'type query param required (sent or accepted).'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(status=status.HTTP_204_NO_CONTENT)
