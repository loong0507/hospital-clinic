from django.urls import path
from patients import views

urlpatterns = [
    path('patients', views.list_patients, name='patient-list'),
    path('patients/<int:patient_id>', views.delete_patient, name='patient-delete'),
]
