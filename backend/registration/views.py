"""A11 创建挂号（事务扣号）/ A12 列表 / A13 详情 / A14 退号 / A15 模拟支付"""
from django.db import transaction
from django.db.models import F
from django.utils import timezone
from datetime import datetime, time, timedelta
from rest_framework.decorators import api_view
from common.response import ok, fail
from common.utils import fmt_dt, fmt_date, money, gen_no, page_args, parse_dt, slice_page
from users.models import SysUser
from patients.models import Patient
from clinical.models import Schedule
from report.models import Message
from .models import Registration, Payment

CANCELLABLE = ('PENDING_PAY', 'BOOKED', 'WAITING')
UNFINISHED = ('PENDING_PAY', 'BOOKED', 'WAITING', 'CALLING', 'IN_CONSULT')
FEE_BY_TITLE = {'主任医师': 10, '副主任医师': 5, '主治医师': 0.01}


def _reg_dto(r, detail=False):
    data = {
        'regId': r.id,
        'regNo': r.reg_no,
        'doctorName': r.doctor.name,
        'departmentName': r.department.name,
        'workDate': fmt_date(r.schedule.work_date),
        'slotTime': fmt_dt(r.slot_time),
        'patientName': r.patient.name,
        'status': r.status,
        'payStatus': r.pay_status,
        'amount': money(r.amount),
        'queueNo': r.queue_no,
    }
    if detail:
        pay = getattr(r, 'payment', None)
        data.update({
            'scheduleId': r.schedule_id,
            'patientId': r.patient_id,
            'doctorId': r.doctor_id,
            'departmentId': r.department_id,
            'createTime': fmt_dt(r.create_time),
            'cancelTime': fmt_dt(r.cancel_time),
            'payTime': fmt_dt(pay.pay_time) if pay else None,
            'expireTime': fmt_dt(r.expire_time),
        })
    return data


def _create_registration(request):
    """A11：行锁扣号 + 创建挂号单，15 分钟未支付。"""
    user = request.user
    patient_id = request.data.get('patientId')
    schedule_id = request.data.get('scheduleId')
    slot_time_raw = request.data.get('slotTime')
    if not patient_id or not schedule_id or not slot_time_raw:
        return fail(400, 'patientId / scheduleId / slotTime 必填')
    patient = Patient.objects.filter(id=patient_id, user=user).first()
    if not patient:
        return fail(400, '就诊人不属于当前用户')
    slot_time = parse_dt(slot_time_raw)
    if not slot_time:
        return fail(400, 'slotTime 格式应为 yyyy-MM-dd HH:mm:ss')

    with transaction.atomic():
        schedule = Schedule.objects.select_for_update().filter(id=schedule_id).first()
        if not schedule:
            return fail(404, '号源不存在')
        if schedule.status != 'OPEN' or schedule.booked_slots >= schedule.total_slots:
            return fail(409, '号源已满')
        doctor = schedule.doctor
        # 不用 slot_time__date：MySQL 5.7 未加载时区表时 Django 会生成
        # DATE(CONVERT_TZ(...))，该函数因缺时区数据返回 NULL，查重永远不命中。
        # 改成当天起止时间范围比较，SQLite/MySQL 都正确。
        day_start = timezone.make_aware(datetime.combine(slot_time.date(), time.min))
        day_end = timezone.make_aware(datetime.combine(slot_time.date(), time.max))
        duplicate = Registration.objects.filter(
            patient=patient, doctor=doctor, status__in=UNFINISHED,
            slot_time__gte=day_start, slot_time__lte=day_end,
        ).exists()
        if duplicate:
            return fail(409, '该就诊人当天已挂该医生的号')
        Schedule.objects.filter(id=schedule_id).update(booked_slots=F('booked_slots') + 1)
        now = timezone.now()
        reg = Registration.objects.create(
            reg_no=gen_no('REG'),
            user=user,
            patient=patient,
            doctor=doctor,
            department=schedule.department,
            schedule=schedule,
            slot_time=slot_time,
            status='PENDING_PAY',
            pay_status='UNPAID',
            amount=FEE_BY_TITLE.get(doctor.title, 0),
            expire_time=now + timedelta(minutes=15),
        )
        Message.objects.create(
            user=user, type='PAYMENT', title='待支付订单提醒',
            content='您有一笔挂号订单待支付，请在 15 分钟内完成。',
            related_id=reg.id,
        )
    return ok({
        'regId': reg.id,
        'regNo': reg.reg_no,
        'status': 'PENDING_PAY',
        'payStatus': 'UNPAID',
        'amount': money(reg.amount),
        'expireTime': fmt_dt(reg.expire_time),
    })


@api_view(['GET', 'POST'])
def registrations(request):
    """A11 创建 / A12 列表，共用一个 URL。"""
    return _create_registration(request) if request.method == 'POST' else _list_registrations(request)


def _list_registrations(request):
    """A12：我的挂号单，status 支持逗号分隔。"""
    user = request.user
    page, size = page_args(request)
    qs = Registration.objects.filter(user=user).select_related(
        'doctor', 'department', 'patient', 'schedule')
    raw = (request.query_params.get('status') or '').strip()
    if raw:
        values = [s.strip() for s in raw.split(',') if s.strip()]
        if values:
            qs = qs.filter(status__in=values)
    total = qs.count()
    return ok({
        'list': [_reg_dto(r) for r in slice_page(qs, page, size)],
        'total': total,
        'page': page,
        'pageSize': size,
    })


@api_view(['GET'])
def registration_detail(request, reg_id):
    """A13：只能看自己的。"""
    r = Registration.objects.filter(id=reg_id, user=request.user).select_related(
        'doctor', 'department', 'patient', 'schedule').first()
    if not r:
        return fail(403, '无权查看该挂号单')
    return ok(_reg_dto(r, detail=True))


@api_view(['POST'])
def cancel_registration(request, reg_id):
    """A14：退号并回退号源；已支付同步标记退款。"""
    with transaction.atomic():
        r = Registration.objects.select_for_update().filter(id=reg_id, user=request.user).first()
        if not r:
            return fail(404, '挂号单不存在')
        if r.status not in CANCELLABLE:
            return fail(409, '已就诊或已完成，不可退号')
        r.status = 'CANCELLED'
        r.cancel_time = timezone.now()
        if r.pay_status == 'PAID':
            r.pay_status = 'REFUNDED'
            Payment.objects.filter(registration=r).update(pay_status='REFUNDED')
        r.save(update_fields=['status', 'cancel_time', 'pay_status'])
        Schedule.objects.filter(id=r.schedule_id).update(booked_slots=F('booked_slots') - 1)
    return ok({'success': True, 'status': 'CANCELLED'})


@api_view(['POST'])
def payments(request):
    """A15：模拟支付，同一 regId 幂等。"""
    reg_id = request.data.get('regId')
    pay_method = request.data.get('payMethod', 'MOCK')
    if not reg_id:
        return fail(400, '缺少 regId')
    if pay_method != 'MOCK':
        return fail(400, '当前仅支持模拟支付 MOCK')
    with transaction.atomic():
        r = Registration.objects.select_for_update().filter(id=reg_id, user=request.user).first()
        if not r:
            return fail(404, '挂号单不存在')
        existing = Payment.objects.filter(registration=r, pay_status='PAID').first()
        if existing:
            return ok(_pay_dto(existing))
        if r.status in ('CANCELLED', 'COMPLETED'):
            return fail(409, '订单已取消或已完成')
        if r.expire_time < timezone.now():
            return fail(409, '订单已过期')
        if r.pay_status == 'PAID':
            return fail(409, '订单已支付')
        pay = Payment.objects.create(
            pay_no=gen_no('PAY'), registration=r, user=request.user,
            amount=r.amount, pay_method='MOCK', pay_status='PAID',
        )
        r.pay_status = 'PAID'
        if r.status == 'PENDING_PAY':
            r.status = 'BOOKED'
        r.save(update_fields=['pay_status', 'status'])
        Message.objects.create(
            user=request.user, type='PAYMENT', title='支付成功',
            content='挂号费已支付成功，请按时到诊。', related_id=r.id,
        )
    return ok(_pay_dto(pay))


def _pay_dto(p):
    return {
        'payId': p.id,
        'payNo': p.pay_no,
        'amount': money(p.amount),
        'payStatus': p.pay_status,
        'payTime': fmt_dt(p.pay_time),
    }
