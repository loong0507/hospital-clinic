"""A16 报告列表 / A17 报告详情 + 扩展接口 messages / records"""
from rest_framework.decorators import api_view
from common.response import ok, fail
from common.utils import fmt_dt, fmt_date, page_args, slice_page
from .models import Report, Message, MedicalRecord


@api_view(['GET'])
def reports(request):
    page, size = page_args(request)
    qs = Report.objects.filter(user=request.user).select_related('registration').order_by('-id')
    patient_id = request.query_params.get('patientId')
    if patient_id:
        qs = qs.filter(registration__patient_id=patient_id)
    total = qs.count()
    items = []
    for r in slice_page(qs, page, size):
        items.append({
            'reportId': r.id,
            'reportNo': r.report_no,
            'reportType': r.report_type,
            'title': r.title,
            'status': r.status,
            'reportTime': fmt_dt(r.report_time),
        })
    return ok({'list': items, 'total': total, 'page': page, 'pageSize': size})


@api_view(['GET'])
def report_detail(request, report_id):
    r = Report.objects.filter(id=report_id, user=request.user).select_related(
        'registration__doctor').first()
    if not r:
        return fail(404, '报告不存在')
    return ok({
        'reportId': r.id,
        'reportNo': r.report_no,
        'title': r.title,
        'reportType': r.report_type,
        'summary': r.summary,
        # PENDING 不返回 fileUrl，前端据此显示"报告出具中"
        'fileUrl': r.file_url if r.status == 'READY' else None,
        'status': r.status,
        'reportTime': fmt_dt(r.report_time),
        'doctorName': r.registration.doctor.name,
        'regId': r.registration_id,
    })


@api_view(['GET'])
def messages(request):
    page, size = page_args(request, default_size=20)
    qs = Message.objects.filter(user=request.user).order_by('-id')
    total = qs.count()
    items = [{
        'id': m.id,
        'type': m.type,
        'title': m.title,
        'content': m.content,
        'relatedId': m.related_id,
        'isRead': m.is_read,
        'createTime': fmt_dt(m.create_time),
    } for m in slice_page(qs, page, size)]
    return ok({'list': items, 'total': total, 'page': page, 'pageSize': size})


@api_view(['PUT'])
def message_read(request, message_id):
    m = Message.objects.filter(id=message_id, user=request.user).first()
    if not m:
        return fail(404, '消息不存在')
    m.is_read = True
    m.save(update_fields=['is_read'])
    return ok({'success': True})


@api_view(['GET'])
def records(request):
    page, size = page_args(request)
    qs = MedicalRecord.objects.filter(user=request.user).select_related(
        'registration__doctor', 'registration__department').order_by('-id')
    patient_id = request.query_params.get('patientId')
    if patient_id:
        qs = qs.filter(registration__patient_id=patient_id)
    total = qs.count()
    items = [{
        'recordId': r.id,
        'regId': r.registration_id,
        'doctorName': r.registration.doctor.name,
        'departmentName': r.registration.department.name,
        'visitDate': fmt_date(r.visit_date),
        'diagnosis': r.diagnosis,
        'createTime': fmt_dt(r.create_time),
    } for r in slice_page(qs, page, size)]
    return ok({'list': items, 'total': total, 'page': page, 'pageSize': size})
