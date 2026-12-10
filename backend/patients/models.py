"""2.2 patient 就诊人表"""
from django.db import models
from users.models import SysUser


class Patient(models.Model):
    RELATION_CHOICES = [
        ('self', '本人'),
        ('classmate', '同学'),
        ('family', '家属'),
    ]
    user = models.ForeignKey(SysUser, on_delete=models.CASCADE, related_name='patients')
    name = models.CharField(max_length=32)
    identity_no = models.CharField(max_length=32)
    relation = models.CharField(max_length=16, choices=RELATION_CHOICES, default='self')
    phone = models.CharField(max_length=20, blank=True, default='')
    is_default = models.BooleanField(default=False)

    class Meta:
        db_table = 'patient'
        constraints = [models.UniqueConstraint(fields=['user', 'identity_no'], name='uniq_patient_user_identity')]

    def __str__(self):
        return '%s(%s)' % (self.name, self.relation)
