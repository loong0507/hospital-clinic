"""A4 就诊人列表 / A5 新增 / A6 删除"""
from rest_framework.decorators import api_view
from rest_framework import status as drf_status
from common.response import ok, fail
from .models import Patient
from registration.models import Registration

RELATIONS = ('self', 'classmate', 'family')
UNFINISHED = ('PENDING_PAY', 'BOOKED', 'WAITING', 'CALLING', 'IN_CONSULT')


def _dto(p):
    return {
        'id': p.id,
        'name': p.name,
        'relation': p.relation,
        'identityNo': p.identity_no,
        'phone': p.phone,
        'isDefault': p.is_default,
    }


@api_view(['GET', 'POST'])
def list_patients(request):
    user = request.user
    if request.method == 'GET':
        qs = Patient.objects.filter(user=user).order_by('-is_default', 'id')[:5]
        items = [_dto(p) for p in qs]
        return ok({'list': items, 'total': len(items)})

    relation = request.data.get('relation')
    identity_no = (request.data.get('identityNo') or '').strip()
    name = (request.data.get('name') or '').strip()
    phone = (request.data.get('phone') or '').strip()
    if relation not in RELATIONS:
        return fail(400, '关系类型不合法')
    if not identity_no or not name:
        return fail(400, '请填写姓名和证件号')
    if Patient.objects.filter(user=user, identity_no=identity_no).exists():
        return fail(409, '该就诊人已存在')
    if Patient.objects.filter(user=user).count() >= 5:
        return fail(409, '就诊人最多添加 5 位')
    p = Patient.objects.create(
        user=user, name=name, identity_no=identity_no,
        relation=relation, phone=phone,
        is_default=not Patient.objects.filter(user=user).exists(),
    )
    return ok({'id': p.id})


@api_view(['DELETE'])
def delete_patient(request, patient_id):
    """删除就诊人。

    外键 Registration.patient 是 PROTECT：只要还有挂号单引用，直接删会抛 ProtectedError。
    策略：
    - 存在未完成/进行中的挂号单（UNFINISHED）→ 拒绝删除，保护正在进行的业务；
    - 仅存在终态挂号单（CANCELLED/COMPLETED 等）→ 连同这些历史单及其支付记录一并清理，
      再删除就诊人。用事务保证一致性，避免留下引用已删就诊人的孤儿数据。
    """
    from django.db import transaction
    from registration.models import Payment

    p = Patient.objects.filter(id=patient_id, user=request.user).first()
    if not p:
        return fail(404, '就诊人不存在')
    if Registration.objects.filter(patient=p, status__in=UNFINISHED).exists():
        return fail(409, '该就诊人存在未完成的挂号单，不能删除')
    with transaction.atomic():
        history = list(Registration.objects.filter(patient=p))
        Payment.objects.filter(registration_id__in=[r.id for r in history]).delete()
        Registration.objects.filter(patient=p).delete()
        p.delete()
    return ok({'success': True})
