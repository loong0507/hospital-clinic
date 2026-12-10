from django.urls import path
from report import views

urlpatterns = [
    path('reports', views.reports, name='report-list'),
    path('reports/<int:report_id>', views.report_detail, name='report-detail'),
    path('messages', views.messages, name='message-list'),
    path('messages/<int:message_id>/read', views.message_read, name='message-read'),
    path('records', views.records, name='record-list'),
]
