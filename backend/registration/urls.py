from django.urls import path
from registration import views

urlpatterns = [
    path('registrations', views.registrations, name='registration-list'),
    path('registrations/<int:reg_id>', views.registration_detail, name='registration-detail'),
    path('registrations/<int:reg_id>/cancel', views.cancel_registration, name='registration-cancel'),
    path('payments', views.payments, name='payment-create'),
]
