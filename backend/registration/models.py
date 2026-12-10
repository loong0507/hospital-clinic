"""2.6 registration / 2.7 payment"""
from django.db import models
from users.models import SysUser
from patients.models import Patient
from clinical.models import Department, Doctor, Schedule


class Registration(models.Model):
    STATUS_CHOICES = [
        ('PENDING_PAY', '待支付'),
        ('BOOKED', '已预约'),
        ('WAITING', '候诊中'),
        ('CALLING', '叫号中'),
        ('IN_CONSULT', '就诊中'),
        ('COMPLETED', '已完成'),
        ('CANCELLED', '已退号'),
    ]
    PAY_CHOICES = [('UNPAID', '未支付'), ('PAID', '已支付'), ('REFUNDED', '已退款')]
    reg_no = models.CharField(max_length=32, unique=True)
    user = models.ForeignKey(SysUser, on_delete=models.CASCADE, related_name='registrations')
    patient = models.ForeignKey(Patient, on_delete=models.PROTECT, related_name='registrations')
    doctor = models.ForeignKey(Doctor, on_delete=models.PROTECT, related_name='registrations')
    department = models.ForeignKey(Department, on_delete=models.PROTECT, related_name='registrations')
    schedule = models.ForeignKey(Schedule, on_delete=models.PROTECT, related_name='registrations')
    slot_time = models.DateTimeField()
    queue_no = models.IntegerField(null=True, blank=True)
    status = models.CharField(max_length=24, choices=STATUS_CHOICES, default='PENDING_PAY')
    pay_status = models.CharField(max_length=16, choices=PAY_CHOICES, default='UNPAID')
    amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    expire_time = models.DateTimeField()
    create_time = models.DateTimeField(auto_now_add=True)
    cancel_time = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'registration'
        ordering = ['-id']


class Payment(models.Model):
    PAY_CHOICES = [('PAID', '已支付'), ('REFUNDED', '已退款')]
    pay_no = models.CharField(max_length=32, unique=True)
    registration = models.OneToOneField(Registration, on_delete=models.PROTECT, related_name='payment')
    user = models.ForeignKey(SysUser, on_delete=models.CASCADE, related_name='payments')
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    pay_method = models.CharField(max_length=16, default='MOCK')
    pay_status = models.CharField(max_length=16, choices=PAY_CHOICES, default='PAID')
    pay_time = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'payment'
        ordering = ['-id']
