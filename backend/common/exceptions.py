"""把 DRF / Django 异常统一转成 {code,message,data} 外壳。"""
from rest_framework.views import exception_handler as drf_exception_handler
from rest_framework.response import Response
from rest_framework import status as drf_status


class ApiError(Exception):
    """业务异常：在视图里 raise ApiError(409, '号源已满') 即可。"""
    def __init__(self, code, message):
        self.code = code
        self.message = message
        super().__init__(message)


def api_exception_handler(exc, context):
    if isinstance(exc, ApiError):
        return Response({'code': exc.code, 'message': exc.message, 'data': None}, status=200)

    response = drf_exception_handler(exc, context)
    if response is None:
        return Response({'code': 500, 'message': '服务异常', 'data': None}, status=200)

    code_map = {
        drf_status.HTTP_400_BAD_REQUEST: 400,
        drf_status.HTTP_401_UNAUTHORIZED: 401,
        drf_status.HTTP_403_FORBIDDEN: 403,
        drf_status.HTTP_404_NOT_FOUND: 404,
        drf_status.HTTP_405_METHOD_NOT_ALLOWED: 400,
        drf_status.HTTP_409_CONFLICT: 409,
    }
    code = code_map.get(response.status_code, 500)
    message = '服务异常'
    detail = response.data
    if isinstance(detail, dict):
        for key in ('detail', 'message', 'non_field_errors'):
            if key in detail:
                value = detail[key]
                message = value[0] if isinstance(value, list) and value else str(value)
                break
        else:
            first = next(iter(detail.values()), None)
            if isinstance(first, list) and first:
                message = str(first[0])
            elif first is not None:
                message = str(first)
    elif isinstance(detail, list) and detail:
        message = str(detail[0])

    if code == 401:
        message = '未登录或登录已过期'
    elif code == 403:
        message = '无权限访问'
    elif code == 404:
        message = '请求的资源不存在'

    return Response({'code': code, 'message': message, 'data': None}, status=200)
