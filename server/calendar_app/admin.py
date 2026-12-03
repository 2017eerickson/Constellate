from django.contrib import admin

from .models import CalendarVisibility, EventInvite, GoogleCalendarConnection

admin.site.register(GoogleCalendarConnection)
admin.site.register(CalendarVisibility)
admin.site.register(EventInvite)
