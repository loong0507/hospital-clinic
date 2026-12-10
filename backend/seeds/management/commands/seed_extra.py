"""追加科室与医生：python manage.py seed_extra

在现有 3 科室 / 6 医生之外，补充 4 个常用校医院科室和 10 名医生。
幂等：按科室 code、医生(科室+姓名) 判断，已存在则跳过，重复运行不会插入重复数据。
执行后请跑 refresh_schedules 为新医生补齐号源。
"""
from django.core.management.base import BaseCommand
from django.db import transaction

from clinical.models import Department, Doctor

DEPARTMENTS = [
    {'name': '儿科', 'code': 'ERKE', 'location': '门诊楼 2 楼', 'sort': 4,
     'description': '儿童常见病、多发病及生长发育咨询'},
    {'name': '皮肤科', 'code': 'PIFUKE', 'location': '门诊楼 3 楼', 'sort': 5,
     'description': '皮肤常见病、过敏性疾病诊疗'},
    {'name': '眼科', 'code': 'YANKE', 'location': '门诊楼 3 楼', 'sort': 6,
     'description': '视力检查、眼表疾病与近视防控'},
    {'name': '中医科', 'code': 'ZHONGYIKE', 'location': '门诊楼 4 楼', 'sort': 7,
     'description': '中医内科调理、针灸推拿与治未病'},
]

DOCTORS = [
    {'dept_code': 'ERKE', 'name': '孙丽', 'title': '主任医师',
     'specialty': '儿童呼吸系统疾病、小儿消化',
     'introduction': '从事儿科临床多年，擅长儿童呼吸道感染、消化不良及生长发育评估。'},
    {'dept_code': 'ERKE', 'name': '吴迪', 'title': '主治医师',
     'specialty': '儿童发热、呼吸道感染',
     'introduction': '专注儿童常见急性病诊疗，注重与家长沟通用药与护理要点。'},
    {'dept_code': 'ERKE', 'name': '郑晓雨', 'title': '主治医师',
     'specialty': '儿童保健、营养与生长发育',
     'introduction': '负责儿童体检、营养指导及常见发育问题咨询。'},

    {'dept_code': 'PIFUKE', 'name': '黄睿', 'title': '副主任医师',
     'specialty': '湿疹、荨麻疹、皮肤过敏',
     'introduction': '擅长过敏性皮肤病的诊断与长期管理，提供规范用药指导。'},
    {'dept_code': 'PIFUKE', 'name': '林静', 'title': '主治医师',
     'specialty': '痤疮、真菌性皮肤病',
     'introduction': '专注青年常见皮肤病治疗与健康宣教。'},

    {'dept_code': 'YANKE', 'name': '何伟', 'title': '主任医师',
     'specialty': '近视防控、眼底检查',
     'introduction': '长期从事眼科临床，擅长青少年近视防控与眼底疾病筛查。'},
    {'dept_code': 'YANKE', 'name': '高翔', 'title': '主治医师',
     'specialty': '结膜炎、干眼症',
     'introduction': '擅长眼表疾病诊疗及用眼卫生指导。'},

    {'dept_code': 'ZHONGYIKE', 'name': '马春华', 'title': '副主任医师',
     'specialty': '中医内科调理、针灸',
     'introduction': '擅长脾胃失调、失眠等常见病的中医调理与针灸治疗。'},
    {'dept_code': 'ZHONGYIKE', 'name': '徐芳', 'title': '主治医师',
     'specialty': '脾胃调理、推拿',
     'introduction': '专注中医适宜技术应用，提供推拿、艾灸等调理服务。'},
    {'dept_code': 'ZHONGYIKE', 'name': '罗宇', 'title': '主治医师',
     'specialty': '中医治未病、养生咨询',
     'introduction': '负责体质辨识、季节养生与亚健康调理咨询。'},
]


class Command(BaseCommand):
    help = '追加 4 个科室和 10 名医生（幂等，不覆盖已有数据）'

    @transaction.atomic
    def handle(self, *args, **options):
        dept_created = 0
        dept_map = {}
        for item in DEPARTMENTS:
            dept, created = Department.objects.get_or_create(
                code=item['code'],
                defaults={
                    'name': item['name'],
                    'location': item['location'],
                    'description': item['description'],
                    'sort': item['sort'],
                },
            )
            dept_map[item['code']] = dept
            if created:
                dept_created += 1
                self.stdout.write('  新建科室：%s (%s)' % (dept.name, dept.code))
            else:
                self.stdout.write('  跳过科室（已存在）：%s' % dept.name)

        doc_created = 0
        for item in DOCTORS:
            dept = dept_map[item['dept_code']]
            doctor, created = Doctor.objects.get_or_create(
                department=dept,
                name=item['name'],
                defaults={
                    'title': item['title'],
                    'specialty': item['specialty'],
                    'introduction': item['introduction'],
                    'status': 'ON_DUTY',
                },
            )
            if created:
                doc_created += 1
                self.stdout.write('  新建医生：%s - %s (%s)' % (dept.name, doctor.name, doctor.title))
            else:
                self.stdout.write('  跳过医生（已存在）：%s' % doctor.name)

        self.stdout.write(self.style.SUCCESS(
            '追加完成：新建科室 %s 个，新建医生 %s 名。' % (dept_created, doc_created)
        ))
        self.stdout.write('下一步请执行：manage.py refresh_schedules 为新医生补齐号源。')
