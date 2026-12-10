"""统一响应外壳 {code, message, data}，全项目只从这里返回。"""
from rest_framework.response import Response


def ok(data=None, message='success'):
    return Response({'code': 200, 'message': message, 'data': data}, status=200)


def fail(code, message, data=None):
    # HTTP 状态码也用业务码，前端 request.js 只读 body.code，两者保持一致便于排查
    return Response({'code': code, 'message': message, 'data': data}, status=200)


def paginated(items, total, page, page_size):
    return ok({'list': items, 'total': total, 'page': page, 'pageSize': page_size})
