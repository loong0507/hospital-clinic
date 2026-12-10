"""WebSocket 路由：ws://<host>/ws/queue/{departmentId}?token=<jwt>"""
from django.urls import re_path
from common.consumers import QueueConsumer

websocket_urlpatterns = [
    re_path(r'^ws/queue/(?P<department_id>\d+)/?$', QueueConsumer.as_asgi()),
]
