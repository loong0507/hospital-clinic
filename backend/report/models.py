"""2.8 report + 扩展：message / medical_record"""
from django.db import models
from users.models import SysUser
from registration.models import Registration


class Report(models.Model):
    TYPE_CHOICES = [('LAB', '检验'), ('IMAGING', '影像')]
    STATUS_CHOICES = [('PENDING', '待出报告'), ('READY', '已出报告')]
    report_no = models.CharField(max_length=32, unique=True)
    registration = models.ForeignKey(Registration, on_delete=models.CASCADE, related_name='reports')
    user = models.ForeignKey(SysUser, on_delete=models.CASCADE, related_name='reports')
    report_type = models.CharField(max_length=24, choices=TYPE_CHOICES, default='LAB')
    title = models.CharField(max_length=128)
    summary = models.TextField(blank=True, default='')
    file_url = models.CharField(max_length=255, blank=True, default='')
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default='PENDING')
    report_time = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'report'
        ordering = ['-id']


class Message(models.Model):
    TYPE_CHOICES = [
        ('CALL', '叫号'), ('REPORT', '报告'), ('PAYMENT', '缴费'), ('NOTICE', '公告'),
    ]
    user = models.ForeignKey(SysUser, on_delete=models.CASCADE, related_name='messages')
    type = models.CharField(max_length=16, choices=TYPE_CHOICES)
    title = models.CharField(max_length=128)
    content = models.TextField(blank=True, default='')
    related_id = models.BigIntegerField(null=True, blank=True)
    is_read = models.BooleanField(default=False)
    create_time = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'message'
        ordering = ['-id']


class MedicalRecord(models.Model):
    registration = models.OneToOneField(Registration, on_delete=models.CASCADE, related_name='record')
    user = models.ForeignKey(SysUser, on_delete=models.CASCADE, related_name='records')
    chief_complaint = models.TextField(blank=True, default='')
    diagnosis = models.TextField(blank=True, default='')
    advice = models.TextField(blank=True, default='')
    prescription = models.TextField(blank=True, default='')
    visit_date = models.DateField()
    create_time = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'medical_record'
        ordering = ['-id']
