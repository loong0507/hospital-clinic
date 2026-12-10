from django.urls import path
from users import views

urlpatterns = [
    path('auth/login', views.login, name='auth-login'),
    path('auth/bind', views.bind, name='auth-bind'),
    path('user/profile', views.profile, name='user-profile'),
]
