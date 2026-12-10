"""A7 科室 / A8 医生 / A9 医生详情 / A10 号源查询"""
from django.db.models import Q, Avg, F
from rest_framework.decorators import api_view
from common.response import ok, fail
from common.utils import fmt_date, date_range
from .models import Department, Doctor, Schedule


@api_view(['GET'])
def departments(request):
    keyword = (request.query_params.get('keyword') or '').strip()
    qs = Department.objects.all()
    if keyword:
        qs = qs.filter(Q(name__icontains=keyword) | Q(code__icontains=keyword))
    items = [{
        'id': d.id,
        'name': d.name,
        'code': d.code,
        'description': d.description,
        'location': d.location,
    } for d in qs]
    return ok(items)


@api_view(['GET'])
def doctors(request):
    department_id = request.query_params.get('departmentId')
    keyword = (request.query_params.get('keyword') or '').strip()
    qs = Doctor.objects.select_related('department').all()
    if department_id:
        qs = qs.filter(department_id=department_id)
    if keyword:
        qs = qs.filter(Q(name__icontains=keyword) | Q(specialty__icontains=keyword))
    items = [{
        'id': d.id,
        'departmentId': d.department_id,
        'departmentName': d.department.name,
        'name': d.name,
        'title': d.title,
        'avatar': d.avatar,
        'specialty': d.specialty,
        'status': d.status,
    } for d in qs]
    return ok(items)


@api_view(['GET'])
def doctor_detail(request, doctor_id):
    d = Doctor.objects.select_related('department').filter(id=doctor_id).first()
    if not d:
        return fail(404, '医生不存在')
    return ok({
        'id': d.id,
        'name': d.name,
        'title': d.title,
        'departmentName': d.department.name,
        'introduction': d.introduction,
        'specialty': d.specialty,
        'avatar': d.avatar,
        'status': d.status,
    })


@api_view(['GET'])
def schedules(request):
    doctor_id = request.query_params.get('doctorId')
    if not doctor_id:
        return fail(400, '缺少 doctorId')
    start, end = date_range(
        request.query_params.get('startDate'),
        request.query_params.get('endDate'),
    )
    qs = Schedule.objects.filter(doctor_id=doctor_id, work_date__gte=start, work_date__lte=end)
    items = [{
        'id': s.id,
        'doctorId': s.doctor_id,
        'workDate': fmt_date(s.work_date),
        'period': s.period,
        'startTime': s.start_time,
        'endTime': s.end_time,
        'totalSlots': s.total_slots,
        'bookedSlots': s.booked_slots,
        'availableSlots': s.total_slots - s.booked_slots,
        'status': s.status,
    } for s in qs]
    return ok(items)
