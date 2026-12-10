"""总路由：所有业务接口挂在 /api/ 下，与小程序 utils/config.js 的 baseUrl 对齐。"""
from django.urls import include, path
from django.http import JsonResponse


def health(request):
    return JsonResponse({'code': 200, 'message': 'success', 'data': {'status': 'UP'}})


urlpatterns = [
    path('health', health),
    path('api/', include('users.urls')),
    path('api/', include('patients.urls')),
    path('api/', include('clinical.urls')),
    path('api/', include('registration.urls')),
    path('api/', include('report.urls')),
]
