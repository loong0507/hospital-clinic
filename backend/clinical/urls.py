from django.urls import path
from clinical import views

urlpatterns = [
    path('departments', views.departments, name='department-list'),
    path('doctors', views.doctors, name='doctor-list'),
    path('doctors/<int:doctor_id>', views.doctor_detail, name='doctor-detail'),
    path('schedules', views.schedules, name='schedule-list'),
]
