"""2.1 sys_user 用户表"""
from django.db import models


class SysUser(models.Model):
    ROLE_CHOICES = [
        ('student', '学生'),
        ('teacher', '教师'),
        ('staff', '教职工'),
    ]
    openid = models.CharField(max_length=64, unique=True)
    role = models.CharField(max_length=16, choices=ROLE_CHOICES, null=True, blank=True)
    identity_no = models.CharField(max_length=32, unique=True, null=True, blank=True)
    name = models.CharField(max_length=32, blank=True, default='')
    phone = models.CharField(max_length=20, blank=True, default='')
    avatar = models.CharField(max_length=255, blank=True, default='')
    create_time = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'sys_user'

    def __str__(self):
        return '%s(%s)' % (self.name or '未绑定', self.openid[:12])

    @property
    def is_bound(self):
        return bool(self.role and self.identity_no)

    # DRF IsAuthenticated 需要；本项目用自建 JWT，不依赖 django.contrib.auth
    is_authenticated = True
    is_anonymous = False
