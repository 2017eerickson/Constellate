from django.urls import path

from .views import (
    CalendarStatusView,
    ClearInviteHistoryView,
    ConnectCalendarView,
    DeleteEventView,
    DisconnectCalendarView,
    EventInviteListCreateView,
    MyCalendarsView,
    RespondInviteView,
    SharedEventsView,
)

urlpatterns = [
    path('connect/', ConnectCalendarView.as_view(), name='calendar-connect'),
    path('disconnect/', DisconnectCalendarView.as_view(), name='calendar-disconnect'),
    path('status/', CalendarStatusView.as_view(), name='calendar-status'),
    path('my-calendars/', MyCalendarsView.as_view(), name='my-calendars'),
    path('events/', SharedEventsView.as_view(), name='shared-events'),
    path('events/delete/<path:calendar_id>/<str:event_id>/', DeleteEventView.as_view(), name='delete-event'),
    path('invites/', EventInviteListCreateView.as_view(), name='event-invites'),
    path('invites/history/', ClearInviteHistoryView.as_view(), name='clear-invite-history'),
    path('invites/<int:pk>/', RespondInviteView.as_view(), name='respond-invite'),
]
