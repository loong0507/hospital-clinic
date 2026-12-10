"""2.3 department / 2.4 doctor / 2.5 schedule —— [B] 写，[A] 读。"""
from django.db import models


class Department(models.Model):
    name = models.CharField(max_length=64)
    code = models.CharField(max_length=32, unique=True)
    description = models.CharField(max_length=255, blank=True, default='')
    location = models.CharField(max_length=64, blank=True, default='')
    sort = models.IntegerField(default=0)

    class Meta:
        db_table = 'department'
        ordering = ['sort', 'id']


class Doctor(models.Model):
    STATUS_CHOICES = [('ON_DUTY', '在岗'), ('OFF_DUTY', '停诊')]
    department = models.ForeignKey(Department, on_delete=models.CASCADE, related_name='doctors')
    name = models.CharField(max_length=32)
    title = models.CharField(max_length=32, blank=True, default='')
    avatar = models.CharField(max_length=255, blank=True, default='')
    introduction = models.TextField(blank=True, default='')
    specialty = models.CharField(max_length=255, blank=True, default='')
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default='ON_DUTY')

    class Meta:
        db_table = 'doctor'
        ordering = ['id']


class Schedule(models.Model):
    STATUS_CHOICES = [('OPEN', '开放'), ('CLOSED', '关闭')]
    PERIOD_CHOICES = [('AM', '上午'), ('PM', '下午')]
    doctor = models.ForeignKey(Doctor, on_delete=models.CASCADE, related_name='schedules')
    department = models.ForeignKey(Department, on_delete=models.CASCADE, related_name='schedules')
    work_date = models.DateField()
    period = models.CharField(max_length=8, choices=PERIOD_CHOICES)
    start_time = models.CharField(max_length=8)
    end_time = models.CharField(max_length=8)
    total_slots = models.IntegerField(default=20)
    booked_slots = models.IntegerField(default=0)
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default='OPEN')

    class Meta:
        db_table = 'schedule'
        ordering = ['work_date', 'start_time', 'id']
        constraints = [models.UniqueConstraint(
            fields=['doctor', 'work_date', 'period'], name='uniq_schedule_doctor_date_period')]
