"""A1 登录 / A2 绑定 / A3 当前用户"""
import json
import urllib.request
from django.conf import settings
from django.db import transaction
from rest_framework.decorators import api_view, permission_classes, authentication_classes
from rest_framework.permissions import AllowAny
from common.auth import issue_token
from common.response import ok, fail
from common.exceptions import ApiError
from common.utils import mask_identity, fmt_dt
from .models import SysUser
from patients.models import Patient

ROLES = ('student', 'teacher', 'staff')


def _openid_from_code(code):
    """真实模式调微信 jscode2session；演示模式直接把 code 当 openid。"""
    if not code:
        raise ApiError(401, '微信 code 无效')
    if settings.MOCK_WECHAT:
        return 'mock-' + code
    if not settings.WECHAT_APPID or not settings.WECHAT_SECRET:
        raise ApiError(500, '后端未配置 WECHAT_APPID / WECHAT_SECRET')
    url = ('https://api.weixin.qq.com/sns/jscode2session?appid=%s&secret=%s'
           '&js_code=%s&grant_type=authorization_code'
           % (settings.WECHAT_APPID, settings.WECHAT_SECRET, code))
    try:
        with urllib.request.urlopen(url, timeout=5) as resp:
            data = json.loads(resp.read().decode())
    except Exception:
        raise ApiError(401, '微信登录服务暂不可用')
    if 'openid' not in data:
        raise ApiError(401, '微信 code 无效或已使用')
    return data['openid']


@api_view(['POST'])
@permission_classes([AllowAny])
@authentication_classes([])
def login(request):
    code = (request.data.get('code') or '').strip()
    openid = _openid_from_code(code)
    user = SysUser.objects.filter(openid=openid).first()
    if not user:
        try:
            with transaction.atomic():
                user = SysUser.objects.create(openid=openid)
        except Exception:
            user = SysUser.objects.filter(openid=openid).first()
    if not user:
        raise ApiError(500, '创建用户失败')
    return ok({
        'token': issue_token(user),
        'userId': user.id,
        'isBound': user.is_bound,
        'role': user.role,
        'name': user.name or None,
    })


@api_view(['POST'])
def bind(request):
    user = request.user
    role = request.data.get('role')
    identity_no = (request.data.get('identityNo') or '').strip()
    name = (request.data.get('name') or '').strip()
    phone = (request.data.get('phone') or '').strip()
    if role not in ROLES:
        return fail(400, '身份类型不合法')
    if not identity_no or not name:
        return fail(400, '请填写学号/工号和姓名')
    if SysUser.objects.filter(identity_no=identity_no).exclude(id=user.id).exists():
        return fail(409, '该学号/工号已被绑定')
    # 绑定即建档：本人信息自动成为就诊人，避免用户填两遍。
    # 用事务保证「用户资料 + 就诊人」要么都写、要么都不写。
    with transaction.atomic():
        user.role = role
        user.identity_no = identity_no
        user.name = name
        user.phone = phone
        user.save()
        # 幂等：已存在同证件号的就诊人就更新，不重复新增
        patient = Patient.objects.filter(user=user, identity_no=identity_no).first()
        if patient:
            patient.name = name
            patient.phone = phone
            patient.relation = 'self'
            patient.save(update_fields=['name', 'phone', 'relation'])
        else:
            Patient.objects.create(
                user=user, name=name, identity_no=identity_no,
                relation='self', phone=phone,
                is_default=not Patient.objects.filter(user=user).exists(),
            )
    return ok({
        'userId': user.id,
        'role': user.role,
        'identityNo': user.identity_no,
        'name': user.name,
        'isBound': True,
    })


@api_view(['GET'])
def profile(request):
    u = request.user
    return ok({
        'userId': u.id,
        'role': u.role,
        'identityNo': mask_identity(u.identity_no),
        'name': u.name,
        'phone': u.phone,
        'avatar': u.avatar,
        'isBound': u.is_bound,
        'createTime': fmt_dt(u.create_time),
    })
