from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/v1/users/', include('user_app.urls')),
    path('api/v1/relationships/', include('relationship_app.urls')),
    path('api/v1/activities/', include('connection_activities_app.urls')),
    path('api/v1/calendar/', include('calendar_app.urls')),
    path('api/v1/shop/', include('gamification_app.urls')),
    path('api/v1/pets/', include('pet_app.urls')),
]
