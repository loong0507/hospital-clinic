"""A1-A17 + 扩展接口实跑断言（Django test Client）"""
import os, json, sys, uuid
from datetime import date, timedelta

# 每次运行生成唯一标识，保证脚本可反复执行（避免重跑时测试用户/学号已存在）
RUN_ID = uuid.uuid4().hex[:10]
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'hospital.settings')
import django
django.setup()
from django.test import Client

c = Client()
fails = []
passed = [0]

def call(method, url, data=None, token=None, expect=200):
    kwargs = {'content_type': 'application/json'}
    if token: kwargs['HTTP_AUTHORIZATION'] = 'Bearer ' + token
    r = getattr(c, method)(url, data=json.dumps(data), **kwargs) if data is not None else getattr(c, method)(url, **kwargs)
    body = json.loads(r.content)
    print('%-6s %-45s => code=%s' % (method.upper(), url, body.get('code')))
    if body.get('code') != expect:
        fails.append('%s %s expect=%s got=%s msg=%s' % (method, url, expect, body.get('code'), body.get('message')))
    return body

def check(cond, msg):
    print(('  OK   ' if cond else '  FAIL ') + msg)
    if cond: passed[0] += 1
    else: fails.append(msg)

# A1 种子用户（seed 里 openid = mock-demo-code）
login = call('post', '/api/auth/login', {'code': 'demo-code'})
token = login['data']['token']
check(login['data']['isBound'] is True, 'A1 种子用户已绑定')
check(bool(token) and login['data']['userId'] > 0, 'A1 返回 token/userId')

login2 = call('post', '/api/auth/login', {'code': 'brand-new-' + RUN_ID})
t2 = login2['data']['token']
check(login2['data']['isBound'] is False, 'A1 新用户 isBound=false')
call('post', '/api/auth/bind', {'role': 'teacher', 'identityNo': 'T' + RUN_ID, 'name': '测试老师'}, token=t2)
# 另一新用户绑同一学号 -> 409
login3 = call('post', '/api/auth/login', {'code': 'another-new-' + RUN_ID})
t3 = login3['data']['token']
call('post', '/api/auth/bind', {'role': 'student', 'identityNo': 'T' + RUN_ID, 'name': '冒名'}, token=t3, expect=409)
call('post', '/api/auth/bind', {'role': 'bad', 'identityNo': 'X', 'name': 'X'}, token=t2, expect=400)

prof = call('get', '/api/user/profile', token=token)
check('****' in (prof['data']['identityNo'] or ''), 'A3 学号脱敏')
call('get', '/api/user/profile', expect=401)

pl = call('get', '/api/patients', token=token)
check(len(pl['data']['list']) == 2, 'A4 就诊人 2 位')
add = call('post', '/api/patients', {'name': '测试家属', 'identityNo': 'TEST' + RUN_ID, 'relation': 'family'}, token=token)
pid = add['data']['id']
call('post', '/api/patients', {'name': '重复', 'identityNo': 'TEST' + RUN_ID, 'relation': 'family'}, token=token, expect=409)
call('delete', '/api/patients/%s' % pid, token=token)
call('delete', '/api/patients/1', token=token, expect=409)  # 有未完成挂号单

depts = call('get', '/api/departments', token=token)
check(len(depts['data']) >= 3, 'A7 科室至少 3 个')
docs = call('get', '/api/doctors?departmentId=1', token=token)
check(len(docs['data']) == 2, 'A8 内科医生 2 位')
detail = call('get', '/api/doctors/1', token=token)
check('introduction' in detail['data'] and 'specialty' in detail['data'], 'A9 详情含简介与擅长')
ss = call('get', '/api/schedules?doctorId=6', token=token)
check(len(ss['data']) > 0 and 'availableSlots' in ss['data'][0], 'A10 号源含 availableSlots')
call('get', '/api/schedules', token=token, expect=400)

# 不写死「今天+N天」：种子号源只在生成当天起 7 天内有效，
# 日期漂移后会查空。改为从库里挑一个未来仍有余号的日期。
from clinical.models import Schedule as _Sched
_cands = [s for s in _Sched.objects.filter(work_date__gte=date.today(), status='OPEN')
          if s.booked_slots < s.total_slots]
d = (_cands[0].work_date if _cands else date.today() + timedelta(days=5)).isoformat()
slot = [s for s in call('get', '/api/schedules?doctorId=1&startDate=%s&endDate=%s' % (d, d), token=token)['data'] if s['availableSlots'] > 0][0]
reg = call('post', '/api/registrations', {'patientId': 1, 'scheduleId': slot['id'], 'slotTime': d + ' 09:30:00'}, token=token)
rid = reg['data']['regId']
check(reg['data']['status'] == 'PENDING_PAY', 'A11 挂号单 PENDING_PAY')
call('post', '/api/registrations', {'patientId': 1, 'scheduleId': slot['id'], 'slotTime': d + ' 09:30:00'}, token=token, expect=409)
call('post', '/api/registrations', {'patientId': 999, 'scheduleId': slot['id'], 'slotTime': d + ' 09:30:00'}, token=token, expect=400)

lst = call('get', '/api/registrations?page=1&pageSize=10', token=token)
check(lst['data']['total'] >= 4 and 'list' in lst['data'] and 'pageSize' in lst['data'], 'A12 分页结构完整')
det = call('get', '/api/registrations/%s' % rid, token=token)
check(det['data']['regId'] == rid, 'A13 详情')
call('get', '/api/registrations/%s' % rid, token=t2, expect=403)

pay = call('post', '/api/payments', {'regId': rid, 'payMethod': 'MOCK'}, token=token)
check(pay['data']['payStatus'] == 'PAID', 'A15 支付成功')
pay2 = call('post', '/api/payments', {'regId': rid, 'payMethod': 'MOCK'}, token=token)
check(pay2['data']['payNo'] == pay['data']['payNo'], 'A15 幂等：单号不变')
det2 = call('get', '/api/registrations/%s' % rid, token=token)['data']
check(det2['status'] == 'BOOKED' and det2['payStatus'] == 'PAID', '支付后 BOOKED/PAID')

call('post', '/api/registrations/%s/cancel' % rid, {}, token=token)
det3 = call('get', '/api/registrations/%s' % rid, token=token)['data']
check(det3['status'] == 'CANCELLED' and det3['payStatus'] == 'REFUNDED', 'A14 退号并退款')
call('post', '/api/registrations/%s/cancel' % rid, {}, token=token, expect=409)
call('post', '/api/payments', {'regId': rid, 'payMethod': 'MOCK'}, token=token, expect=409)

rpts = call('get', '/api/reports?page=1&pageSize=10', token=token)
check(rpts['data']['total'] == 3, 'A16 报告 3 条')
r3 = call('get', '/api/reports/3', token=token)['data']
check(r3['status'] == 'PENDING' and r3['fileUrl'] is None, 'A17 PENDING 不返回 fileUrl')
r1 = call('get', '/api/reports/1', token=token)['data']
check(bool(r1['fileUrl']) and bool(r1['doctorName']), 'A17 READY 返回 fileUrl/doctorName')

msgs = call('get', '/api/messages?page=1&pageSize=20', token=token)
check(msgs['data']['total'] >= 4, '消息列表非空')
call('put', '/api/messages/1/read', {}, token=token)
check(any(m['isRead'] for m in call('get', '/api/messages', token=token)['data']['list']), '标记已读')
recs = call('get', '/api/records', token=token)
check(recs['data']['total'] >= 2, '就诊记录非空')

print('\n=== 结果 ===')
if fails:
    print('失败 %d 项:' % len(fails))
    for f in fails: print(' -', f)
    sys.exit(1)
print('全部 %d 项接口断言通过' % passed[0])
