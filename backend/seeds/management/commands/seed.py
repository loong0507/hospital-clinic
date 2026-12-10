"""种子数据：python manage.py seed

幂等：已有科室/用户则跳过，重复执行不会产生重复数据。
覆盖字典第 8 节验收清单：3 科室 / 6 医生 / 7 天排班 / 挂号单 / 报告 / 消息 / 就诊记录。
"""
from datetime import datetime, time, timedelta
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from users.models import SysUser
from patients.models import Patient
from clinical.models import Department, Doctor, Schedule
from registration.models import Registration, Payment
from report.models import Report, Message, MedicalRecord


DOCTORS = [
    ('内科', '李文静', '主任医师', '从事内科临床工作多年，擅长呼吸系统与心血管常见病诊治。', '呼吸系统疾病、高血压', 'ON_DUTY'),
    ('内科', '陈志远', '主治医师', '校医院内科主治医师，关注学生常见不适与慢性病随访。', '发热、胃肠道疾病', 'ON_DUTY'),
    ('外科', '王海峰', '副主任医师', '外科副主任医师，擅长运动损伤与普外常见病的评估。', '运动损伤、外科感染', 'ON_DUTY'),
    ('外科', '刘敏', '主治医师', '从事校医院外科门诊工作，注重就诊后的康复指导。', '外伤处理、换药', 'ON_DUTY'),
    ('口腔科', '赵雅琴', '主治医师', '口腔科主治医师，提供口腔检查与基础治疗服务。', '牙体牙髓、口腔预防', 'ON_DUTY'),
    ('口腔科', '周明', '副主任医师', '口腔科副主任医师，擅长口腔修复与牙周治疗。', '牙周病、口腔修复', 'OFF_DUTY'),
]
DEPARTMENTS = [
    ('内科', 'NEIKE', '常见病、多发病及慢性病复诊咨询', '门诊楼 2 楼', 1),
    ('外科', 'WAIKE', '外科常见疾病与伤口处理', '门诊楼 3 楼', 2),
    ('口腔科', 'KOUQIANG', '口腔检查与基础治疗', '门诊楼 4 楼', 3),
]


class Command(BaseCommand):
    help = '初始化校医院演示数据（幂等）'

    @transaction.atomic
    def handle(self, *args, **options):
        if Department.objects.exists():
            self.stdout.write(self.style.WARNING('已有科室数据，跳过种子初始化。如需重建请先清空数据库。'))
            return

        today = timezone.localdate()
        depts = {}
        for name, code, desc, loc, sort in DEPARTMENTS:
            depts[name] = Department.objects.create(
                name=name, code=code, description=desc, location=loc, sort=sort)

        doctors = {}
        for dept_name, name, title, intro, specialty, status in DOCTORS:
            doctors[name] = Doctor.objects.create(
                department=depts[dept_name], name=name, title=title,
                introduction=intro, specialty=specialty, status=status)

        for doctor in doctors.values():
            for d in range(7):
                work_date = today + timedelta(days=d)
                for period, start, end in (('AM', '08:30:00', '12:00:00'), ('PM', '14:00:00', '17:30:00')):
                    Schedule.objects.create(
                        doctor=doctor, department=doctor.department, work_date=work_date,
                        period=period, start_time=start, end_time=end,
                        total_slots=10, booked_slots=0, status='OPEN')

        user, _ = SysUser.objects.get_or_create(
            openid='mock-demo-code',
            defaults={'role': 'student', 'identity_no': '2021000123', 'name': '张铭龙', 'phone': '13592752379'},
        )
        p1, _ = Patient.objects.get_or_create(
            user=user, identity_no='2021000123',
            defaults={'name': '张铭龙', 'relation': 'self', 'phone': '13592752379', 'is_default': True})
        p2, _ = Patient.objects.get_or_create(
            user=user, identity_no='2021800231',
            defaults={'name': '陈晓', 'relation': 'family', 'phone': '', 'is_default': False})

        now = timezone.now()
        s1 = Schedule.objects.filter(doctor=doctors['李文静'], work_date=today, period='AM').first()
        s2 = Schedule.objects.filter(doctor=doctors['陈志远'], work_date=today, period='AM').first()
        s3 = Schedule.objects.filter(doctor=doctors['李文静'], work_date=today + timedelta(days=1), period='PM').first()

        r1 = Registration.objects.create(
            reg_no='REG' + now.strftime('%Y%m%d') + '0001', user=user, patient=p1,
            doctor=doctors['李文静'], department=depts['内科'], schedule=s1,
            slot_time=timezone.make_aware(datetime.combine(today, time(hour=9))),
            status='BOOKED', pay_status='PAID', amount=25,
            expire_time=now + timedelta(minutes=15), queue_no=3)
        r2 = Registration.objects.create(
            reg_no='REG' + now.strftime('%Y%m%d') + '0002', user=user, patient=p2,
            doctor=doctors['陈志远'], department=depts['内科'], schedule=s2,
            slot_time=timezone.make_aware(datetime.combine(today, time(hour=10))),
            status='COMPLETED', pay_status='PAID', amount=15,
            expire_time=now + timedelta(minutes=15), queue_no=1)
        r3 = Registration.objects.create(
            reg_no='REG' + now.strftime('%Y%m%d') + '0003', user=user, patient=p1,
            doctor=doctors['李文静'], department=depts['内科'], schedule=s3,
            slot_time=timezone.make_aware(datetime.combine(today + timedelta(days=1), time(hour=14))),
            status='PENDING_PAY', pay_status='UNPAID', amount=25,
            expire_time=now + timedelta(minutes=15))
        for reg in (r1, r2):
            Payment.objects.create(
                pay_no='PAY' + now.strftime('%Y%m%d') + str(reg.id).zfill(4),
                registration=reg, user=user, amount=reg.amount, pay_method='MOCK', pay_status='PAID')
        Schedule.objects.filter(id=s1.id).update(booked_slots=1)
        Schedule.objects.filter(id=s2.id).update(booked_slots=1)
        Schedule.objects.filter(id=s3.id).update(booked_slots=1)

        Report.objects.create(
            report_no='RPT0001', registration=r2, user=user, report_type='LAB',
            title='血常规检验报告', summary='各项指标正常，未见异常。',
            file_url='https://example.com/reports/rpt0001.pdf', status='READY', report_time=now)
        Report.objects.create(
            report_no='RPT0002', registration=r1, user=user, report_type='IMAGING',
            title='胸部影像检查', summary='影像未见明显异常。',
            file_url='https://example.com/reports/rpt0002.pdf', status='READY', report_time=now)
        Report.objects.create(
            report_no='RPT0003', registration=r3, user=user, report_type='LAB',
            title='尿常规检验报告', summary='', file_url='', status='PENDING', report_time=None)

        Message.objects.create(user=user, type='NOTICE', title='门诊服务上线通知',
                               content='患者端支持在线预约、模拟支付、报告查询与候诊提醒，欢迎使用。')
        Message.objects.create(user=user, type='CALL', title='候诊提醒',
                               content='您当前候诊序号为 3，请留意叫号提示，到诊室前等候。', related_id=r1.id)
        Message.objects.create(user=user, type='REPORT', title='检验报告已出具',
                               content='血常规检查报告已出具，可在报告中心查看。', related_id=1, is_read=True)
        Message.objects.create(user=user, type='PAYMENT', title='待支付订单提醒',
                               content='您有一笔挂号订单待支付，请在 15 分钟内完成。', related_id=r3.id)

        MedicalRecord.objects.create(
            registration=r2, user=user, chief_complaint='发热伴咽痛一天',
            diagnosis='急性上呼吸道感染', advice='多饮水、注意休息，必要时复诊',
            prescription='对乙酰氨基酚片（演示）', visit_date=today)
        MedicalRecord.objects.create(
            registration=r1, user=user, chief_complaint='常规复诊',
            diagnosis='血压随访', advice='保持规律作息，按月监测血压',
            prescription='', visit_date=today)

        self.stdout.write(self.style.SUCCESS(
            '种子数据完成：3 科室 / 6 医生 / %d 号源 / 3 挂号单 / 3 报告 / 4 消息 / 2 就诊记录'
            % Schedule.objects.count()))
