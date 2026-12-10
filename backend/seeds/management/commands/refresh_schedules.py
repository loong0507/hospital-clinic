"""刷新号源：python manage.py refresh_schedules

只补不删：为所有医生补齐「今天起 7 天 × 上午/下午」的号源，
已存在（同 doctor + work_date + period）的跳过，不删任何旧数据。

用途：种子号源是静态生成的，过几天会过期。答辩前跑一次这个命令，
号源自动续到未来 7 天，且不动科室/医生/挂号单/支付/报告。

幂等：重复执行不会产生重复号源（数据库有 uniq_schedule_doctor_date_period 约束，
命令也先查后建双保险）。停诊医生同样补号源（简洁起见不做状态过滤）。
"""
from datetime import timedelta
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from clinical.models import Doctor, Schedule


class Command(BaseCommand):
    help = '为所有医生补齐未来 7 天号源（只补不删，幂等）'

    def add_arguments(self, parser):
        parser.add_argument(
            '--days', type=int, default=7,
            help='要补齐的天数，默认 7 天',
        )

    @transaction.atomic
    def handle(self, *args, **options):
        days = options['days']
        today = timezone.localdate()
        doctors = list(Doctor.objects.all().order_by('id'))
        if not doctors:
            self.stdout.write(self.style.WARNING('没有医生数据，请先 seed 或在 Navicat 添加医生。'))
            return

        total_created = 0
        total_skipped = 0
        periods = (('AM', '08:30:00', '12:00:00'), ('PM', '14:00:00', '17:30:00'))

        for doctor in doctors:
            for d in range(days):
                work_date = today + timedelta(days=d)
                for period, start, end in periods:
                    # 先查后建：数据库有唯一约束，这里再查一次保证幂等不报错
                    exists = Schedule.objects.filter(
                        doctor=doctor, work_date=work_date, period=period,
                    ).exists()
                    if exists:
                        total_skipped += 1
                        continue
                    Schedule.objects.create(
                        doctor=doctor,
                        department=doctor.department,
                        work_date=work_date,
                        period=period,
                        start_time=start,
                        end_time=end,
                        total_slots=10,
                        booked_slots=0,
                        status='OPEN',
                    )
                    total_created += 1

        self.stdout.write(self.style.SUCCESS(
            '号源刷新完成：医生 %s 位，未来 %s 天；新建 %s 条，跳过（已存在）%s 条。'
            % (len(doctors), days, total_created, total_skipped)
        ))
        self.stdout.write('过期号源未删除（被挂号单引用的必须保留，未引用的也不动，避免误删历史数据）。')
