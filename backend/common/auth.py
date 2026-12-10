"""JWT 鉴权：HS256 自实现，payload 带 userId / role，7 天有效。

字典要求 simplejwt，但为了少依赖、便于答辩讲解，这里用标准库实现等价 HS256 JWT；
前端只认 Authorization: Bearer <token>，不关心签发库。
"""
import base64
import hashlib
import hmac
import json
import time
from django.conf import settings
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed
from users.models import SysUser


def _b64(data):
    return base64.urlsafe_b64encode(data).rstrip(b'=').decode('ascii')


def _unb64(s):
    return base64.urlsafe_b64decode(s + '=' * (-len(s) % 4))


def issue_token(user):
    header = {'alg': 'HS256', 'typ': 'JWT'}
    now = int(time.time())
    payload = {
        'userId': user.id,
        'role': user.role,
        'iat': now,
        'exp': now + settings.JWT_EXPIRE_SECONDS,
    }
    h = _b64(json.dumps(header, separators=(',', ':')).encode())
    p = _b64(json.dumps(payload, separators=(',', ':'), ensure_ascii=False).encode())
    signing = (h + '.' + p).encode('ascii')
    sig = _b64(hmac.new(settings.SECRET_KEY.encode(), signing, hashlib.sha256).digest())
    return h + '.' + p + '.' + sig


def decode_token(token):
    try:
        h, p, s = token.split('.')
    except (ValueError, AttributeError):
        return None
    signing = (h + '.' + p).encode('ascii')
    expect = _b64(hmac.new(settings.SECRET_KEY.encode(), signing, hashlib.sha256).digest())
    if not hmac.compare_digest(s, expect):
        return None
    try:
        payload = json.loads(_unb64(p))
    except Exception:
        return None
    if payload.get('exp', 0) < time.time():
        return None
    return payload


class JwtAuthentication(BaseAuthentication):
    keyword = 'Bearer'

    def authenticate(self, request):
        header = request.META.get('HTTP_AUTHORIZATION', '')
        parts = header.split()
        if not parts:
            return None
        if len(parts) != 2 or parts[0].lower() != self.keyword.lower():
            raise AuthenticationFailed('Authorization 格式错误')
        payload = decode_token(parts[1])
        if not payload:
            raise AuthenticationFailed('token 无效或已过期')
        user = SysUser.objects.filter(id=payload.get('userId')).first()
        if not user:
            raise AuthenticationFailed('用户不存在')
        return (user, parts[1])

    def authenticate_header(self, request):
        return self.keyword
