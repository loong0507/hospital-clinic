/**
 * 演示数据层：严格按《接口字段字典_v1.md》的路径、camelCase 字段、状态枚举和
 * {code,message,data} 外壳模拟患者端 A1–A17 + 扩展接口，并为 P9 候诊页提供
 * B4/B5 的演示实现与事件推送。后端就绪后把 config.useMock 改为 false 即可，
 * 页面代码无需修改。
 *
 * 注意：所有数据均为虚构演示数据，不涉及真实患者信息。
 */
const config = require('./config')
const util = require('./util')

const KEY = config.storage.mockDb

const ok = data => ({ code: 200, message: 'success', data: data === undefined ? null : data })
const fail = (code, message) => ({ code, message, data: null })
const now = () => util.formatTime(new Date())
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))

function parseQuery(url) {
  const idx = String(url).indexOf('?')
  if (idx < 0) return {}
  const result = {}
  String(url).slice(idx + 1).split('&').forEach(pair => {
    if (!pair) return
    const kv = pair.split('=')
    try {
      result[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || '')
    } catch (e) {
      result[kv[0]] = kv[1] || ''
    }
  })
  return result
}

function seedDb() {
  const t = util.today()
  const departments = [
    { id: 1, name: '内科', code: 'NEIKE', description: '常见病、多发病及慢性病复诊咨询', location: '门诊楼 2 楼', sort: 1 },
    { id: 2, name: '外科', code: 'WAIKE', description: '外科常见疾病与伤口处理', location: '门诊楼 3 楼', sort: 2 },
    { id: 3, name: '口腔科', code: 'KOUQIANG', description: '口腔检查与基础治疗', location: '门诊楼 4 楼', sort: 3 }
  ]
  const doctors = [
    { id: 1, departmentId: 1, name: '李文静', title: '主任医师', avatar: '', introduction: '从事内科临床工作多年，擅长呼吸系统与心血管常见病诊治。', specialty: '呼吸系统疾病、高血压', status: 'ON_DUTY' },
    { id: 2, departmentId: 1, name: '陈志远', title: '主治医师', avatar: '', introduction: '校医院内科主治医师，关注学生常见不适与慢性病随访。', specialty: '发热、胃肠道疾病', status: 'ON_DUTY' },
    { id: 3, departmentId: 2, name: '王海峰', title: '副主任医师', avatar: '', introduction: '外科副主任医师，擅长运动损伤与普外常见病的评估。', specialty: '运动损伤、外科感染', status: 'ON_DUTY' },
    { id: 4, departmentId: 2, name: '刘敏', title: '主治医师', avatar: '', introduction: '从事校医院外科门诊工作，注重就诊后的康复指导。', specialty: '外伤处理、换药', status: 'ON_DUTY' },
    { id: 5, departmentId: 3, name: '赵雅琴', title: '主治医师', avatar: '', introduction: '口腔科主治医师，提供口腔检查与基础治疗服务。', specialty: '牙体牙髓、口腔预防', status: 'ON_DUTY' },
    { id: 6, departmentId: 3, name: '周明', title: '副主任医师', avatar: '', introduction: '口腔科副主任医师，擅长口腔修复与牙周治疗。', specialty: '牙周病、口腔修复', status: 'OFF_DUTY' }
  ]
  const schedules = []
  let sid = 1
  doctors.forEach((doc, di) => {
    for (let d = 0; d < 7; d++) {
      const workDate = util.addDays(t, d)
      ;['AM', 'PM'].forEach((period, pi) => {
        // 少量关闭的号源批次，用来演示“停诊 / 号源已满”
        if ((di + d + pi) % 13 === 7) return
        schedules.push({
          id: sid++,
          doctorId: doc.id,
          departmentId: doc.departmentId,
          workDate,
          period,
          startTime: period === 'AM' ? '08:30:00' : '14:00:00',
          endTime: period === 'AM' ? '12:00:00' : '17:30:00',
          totalSlots: 20,
          bookedSlots: (di * 3 + d * 2 + pi * 5) % 14,
          status: doc.status === 'OFF_DUTY' && d === 0 ? 'CLOSED' : 'OPEN'
        })
      })
    }
  })

  const patients = [
    { id: 1, userId: 1, name: '张铭龙', identityNo: '2021000123', relation: 'self', phone: '135****2379', isDefault: true },
    { id: 2, userId: 1, name: '陈晓', identityNo: '2021800231', relation: 'family', phone: '', isDefault: false }
  ]

  const sched = (doctorId, dayOffset, period) => schedules.find(s =>
    s.doctorId === doctorId && s.workDate === util.addDays(t, dayOffset) && s.period === period)

  const s1 = sched(1, 0, 'AM')
  const s2 = sched(2, 0, 'AM')
  const s3 = sched(5, 2, 'PM')
  const expire = util.formatTime(new Date(Date.now() + 15 * 60 * 1000))
  const registrations = [
    {
      regId: 1001, regNo: 'REG202612030001', userId: 1, patientId: 1, doctorId: 1, departmentId: 1,
      scheduleId: s1 ? s1.id : schedules[0].id, slotTime: t + ' 09:00:00', queueNo: 3,
      status: 'BOOKED', payStatus: 'PAID', amount: 25, expireTime: expire, createTime: now(), cancelTime: null
    },
    {
      regId: 1002, regNo: 'REG202612030002', userId: 1, patientId: 2, doctorId: 2, departmentId: 1,
      scheduleId: s2 ? s2.id : schedules[1].id, slotTime: t + ' 10:30:00', queueNo: 8,
      status: 'COMPLETED', payStatus: 'PAID', amount: 15, expireTime: expire, createTime: now(), cancelTime: null
    },
    {
      regId: 1003, regNo: 'REG202612030003', userId: 1, patientId: 1, doctorId: 5, departmentId: 3,
      scheduleId: s3 ? s3.id : schedules[10].id, slotTime: util.addDays(t, 2) + ' 15:00:00', queueNo: null,
      status: 'PENDING_PAY', payStatus: 'UNPAID', amount: 15, expireTime: expire, createTime: now(), cancelTime: null
    }
  ]
  const payments = [
    { payId: 1, payNo: 'PAY202612030001', regId: 1001, userId: 1, amount: 25, payMethod: 'MOCK', payStatus: 'PAID', payTime: now() },
    { payId: 2, payNo: 'PAY202612030002', regId: 1002, userId: 1, amount: 15, payMethod: 'MOCK', payStatus: 'PAID', payTime: now() }
  ]
  // 1002 作为已完成的历史单，预置病历和报告供各 tab 展示；
  // 1001 留给流程演示，不预置结果，点「完成就诊」后才会生成。
  const reports = [
    { reportId: 1, reportNo: 'RPT202612030001', regId: 1002, userId: 1, reportType: 'LAB', title: '血常规检查报告', summary: '各项指标均在参考范围内，未见明显异常。', fileUrl: '', status: 'READY', reportTime: now(), doctorName: '陈志远' },
    { reportId: 2, reportNo: 'RPT202612030002', regId: 1002, userId: 1, reportType: 'IMAGING', title: '胸部 X 线检查报告', summary: '', fileUrl: '', status: 'PENDING', reportTime: null, doctorName: '陈志远' }
  ]
  const messages = [
    { id: 1, type: 'NOTICE', title: '门诊服务上线通知', content: '患者端支持在线预约、模拟支付、报告查询与候诊提醒，欢迎使用。', relatedId: null, isRead: false, createTime: now() },
    { id: 2, type: 'CALL', title: '候诊提醒', content: '您当前候诊序号为 3，请留意叫号提示，到诊室前等候。', relatedId: 1001, isRead: false, createTime: now() },
    { id: 3, type: 'REPORT', title: '检验报告已出具', content: '血常规检查报告已出具，可在报告中心查看。', relatedId: 1, isRead: true, createTime: now() },
    { id: 4, type: 'PAYMENT', title: '待支付订单提醒', content: '您有一笔挂号订单待支付，请在 15 分钟内完成。', relatedId: 1003, isRead: false, createTime: now() }
  ]
  const records = [
    { recordId: 1, regId: 1002, doctorName: '陈志远', departmentName: '内科', visitDate: t, diagnosis: '急性上呼吸道感染', chiefComplaint: '发热伴咽痛一天', advice: '多饮水、注意休息，必要时复诊', prescription: '对乙酰氨基酚片（演示）', createTime: now() }
  ]

  return {
    user: { id: 1, openid: 'mock-openid', role: 'student', identityNo: '2021000123', name: '张铭龙', phone: '', avatar: '', isBound: true },
    departments, doctors, schedules, patients, registrations, payments, reports, messages, records,
    counters: { reg: 1003, pay: 2, patient: 2, message: 4, report: 2 }
  }
}

function readDb() {
  let db = null
  try {
    db = wx.getStorageSync(KEY)
  } catch (e) {
    db = null
  }
  if (!db || !db.schedules || !db.registrations) {
    db = seedDb()
    try { wx.setStorageSync(KEY, db) } catch (e) {}
  }
  return db
}

function writeDb(db) {
  try { wx.setStorageSync(KEY, db) } catch (e) {}
}

function decorateReg(db, reg) {
  const schedule = db.schedules.find(s => s.id === reg.scheduleId) || {}
  const doctor = db.doctors.find(d => d.id === reg.doctorId) || {}
  const dept = db.departments.find(d => d.id === reg.departmentId) || {}
  const patient = db.patients.find(p => p.id === reg.patientId) || {}
  return Object.assign({}, reg, {
    doctorName: doctor.name || '',
    doctorTitle: doctor.title || '',
    departmentName: dept.name || '',
    workDate: schedule.workDate || '',
    patientName: patient.name || ''
  })
}

function paginate(list, query) {
  const page = Math.max(1, Number(query.page) || 1)
  const pageSize = Math.min(50, Math.max(1, Number(query.pageSize) || 10))
  const start = (page - 1) * pageSize
  return { list: list.slice(start, start + pageSize), total: list.length, page, pageSize }
}

const listeners = []
function subscribe(fn) {
  listeners.push(fn)
  return function unsubscribe() {
    const i = listeners.indexOf(fn)
    if (i >= 0) listeners.splice(i, 1)
  }
}
function emit(payload) {
  listeners.slice().forEach(fn => {
    try { fn(payload) } catch (e) {}
  })
}

function addMessage(db, type, title, content, relatedId) {
  db.counters.message += 1
  const msg = {
    id: db.counters.message, type, title, content,
    relatedId: relatedId === undefined ? null : relatedId,
    isRead: false, createTime: now()
  }
  db.messages.push(msg)
  return msg
}

// B6/B7 模拟：就诊完成时生成病历 + 报告 + 消息。
// 按 regId 幂等，避免重复点击产生重复病历和报告。
function buildVisitResult(db, reg) {
  const doctor = db.doctors.find(d => d.id === reg.doctorId) || {}
  const dept = db.departments.find(d => d.id === reg.departmentId) || {}
  const patient = db.patients.find(p => p.id === reg.patientId) || {}
  const result = { recordId: null, reportIds: [] }

  if (!db.records.some(x => x.regId === reg.regId)) {
    const maxId = db.records.reduce((m, x) => Math.max(m, x.recordId), 0)
    db.counters.record = Math.max(db.counters.record || 0, maxId) + 1
    const recordId = db.counters.record
    db.records.push({
      recordId, regId: reg.regId,
      doctorName: doctor.name || '', departmentName: dept.name || '',
      visitDate: decorateReg(db, reg).workDate || util.today(),
      diagnosis: '演示诊断 · ' + String(doctor.specialty || '常见病').split('、')[0],
      chiefComplaint: (patient.name || '就诊人') + '：按模拟流程完成本次就诊',
      advice: '注意休息，按医嘱用药，不适随诊',
      prescription: '演示处方（非真实用药）',
      createTime: now()
    })
    result.recordId = recordId
  }

  if (!db.reports.some(x => x.regId === reg.regId)) {
    const labId = ++db.counters.report
    db.reports.push({
      reportId: labId,
      reportNo: 'RPT' + util.today().replace(/-/g, '') + String(labId).slice(-4).padStart(4, '0'),
      regId: reg.regId, userId: db.user.id, reportType: 'LAB', title: '血常规检查报告',
      summary: '各项指标均在参考范围内（模拟生成）。', fileUrl: '', status: 'READY',
      reportTime: now(), doctorName: doctor.name || ''
    })
    result.reportIds.push(labId)
    addMessage(db, 'REPORT', '检验报告已出具', '血常规检查报告已出具，可在报告中心查看。', labId)

    const imgId = ++db.counters.report
    db.reports.push({
      reportId: imgId,
      reportNo: 'RPT' + util.today().replace(/-/g, '') + String(imgId).slice(-4).padStart(4, '0'),
      regId: reg.regId, userId: db.user.id, reportType: 'IMAGING', title: '胸部 X 线检查报告',
      summary: '', fileUrl: '', status: 'PENDING', reportTime: null, doctorName: doctor.name || ''
    })
    result.reportIds.push(imgId)
    addMessage(db, 'REPORT', '影像报告出具中', '胸部 X 线检查报告正在出具中，请稍后查看。', imgId)
  }
  addMessage(db, 'NOTICE', '就诊已完成', '本次就诊已完成，可在就诊记录中查看病历。', reg.regId)
  return result
}

function route(db, path, method, p) {
  let m

  // A1 登录
  if (path === '/auth/login' && method === 'POST') {
    const token = 'mock-token-' + Date.now()
    wx.setStorageSync(config.storage.token, token)
    wx.setStorageSync(config.storage.userId, db.user.id)
    return ok({
      token, userId: db.user.id, isBound: !!db.user.isBound,
      role: db.user.role || null, name: db.user.name || null
    })
  }

  // A2 身份绑定
  if (path === '/auth/bind' && method === 'POST') {
    if (['student', 'teacher', 'staff'].indexOf(p.role) < 0) return fail(400, '身份类型不合法')
    if (!p.identityNo || !p.name) return fail(400, '请填写学号/工号和姓名')
    db.user.role = p.role
    db.user.identityNo = p.identityNo
    db.user.name = p.name
    db.user.phone = p.phone || ''
    db.user.isBound = true
    // 绑定即建档：本人信息同步为就诊人（幂等，已存在则更新）
    const selfPatient = db.patients.find(x => x.identityNo === p.identityNo)
    if (selfPatient) {
      selfPatient.name = p.name
      selfPatient.phone = p.phone || ''
      selfPatient.relation = 'self'
    } else {
      db.counters.patient += 1
      db.patients.push({
        id: db.counters.patient, name: p.name, identityNo: p.identityNo,
        relation: 'self', phone: p.phone || '', isDefault: db.patients.length === 0
      })
    }
    writeDb(db)
    return ok({ userId: db.user.id, role: db.user.role, identityNo: db.user.identityNo, name: db.user.name, isBound: true })
  }

  // A3 当前用户
  if (path === '/user/profile' && method === 'GET') {
    return ok(Object.assign({}, db.user, { identityNo: util.maskIdentity(db.user.identityNo) }))
  }

  // A4/A5/A6 就诊人
  if (path === '/patients' && method === 'GET') {
    return ok({ list: db.patients.slice(), total: db.patients.length })
  }
  if (path === '/patients' && method === 'POST') {
    if (!p.name || !p.identityNo) return fail(400, '请填写就诊人姓名和证件号')
    if (['self', 'classmate', 'family'].indexOf(p.relation) < 0) return fail(400, '就诊人关系不合法')
    if (db.patients.some(x => x.identityNo === p.identityNo)) return fail(409, '该就诊人已存在')
    db.counters.patient += 1
    const id = db.counters.patient
    db.patients.push({ id, userId: db.user.id, name: p.name, identityNo: p.identityNo, relation: p.relation, phone: p.phone || '', isDefault: db.patients.length === 0 })
    writeDb(db)
    return ok({ id })
  }
  m = path.match(/^\/patients\/(\d+)$/)
  if (m && method === 'DELETE') {
    const id = Number(m[1])
    const busy = db.registrations.some(r => r.patientId === id && ['PENDING_PAY', 'BOOKED', 'WAITING', 'CALLING', 'IN_CONSULT'].indexOf(r.status) >= 0)
    if (busy) return fail(409, '该就诊人存在未完成的挂号单，不能删除')
    db.patients = db.patients.filter(x => x.id !== id)
    writeDb(db)
    return ok({ success: true })
  }

  // A7 科室
  if (path === '/departments' && method === 'GET') {
    const keyword = String(p.keyword || '').trim()
    const list = db.departments.filter(d => !keyword || d.name.indexOf(keyword) >= 0 || d.code.indexOf(keyword) >= 0)
      .sort((a, b) => a.sort - b.sort)
    return ok(list)
  }

  // A8/A9 医生
  if (path === '/doctors' && method === 'GET') {
    const keyword = String(p.keyword || '').trim()
    const list = db.doctors.filter(d => {
      const dept = db.departments.find(x => x.id === d.departmentId) || {}
      const matchDept = !p.departmentId || String(d.departmentId) === String(p.departmentId)
      const matchKey = !keyword || d.name.indexOf(keyword) >= 0 || (d.specialty || '').indexOf(keyword) >= 0
      return matchDept && matchKey
    }).map(d => {
      const dept = db.departments.find(x => x.id === d.departmentId) || {}
      return Object.assign({}, d, { departmentName: dept.name || '' })
    })
    return ok(list)
  }
  m = path.match(/^\/doctors\/(\d+)$/)
  if (m && method === 'GET') {
    const doc = db.doctors.find(d => d.id === Number(m[1]))
    if (!doc) return fail(404, '医生不存在')
    const dept = db.departments.find(x => x.id === doc.departmentId) || {}
    return ok(Object.assign({}, doc, { departmentName: dept.name || '' }))
  }

  // A10 号源
  if (path === '/schedules' && method === 'GET') {
    if (!p.doctorId) return fail(400, '缺少医生 ID')
    const startDate = p.startDate || util.today()
    const endDate = p.endDate || util.addDays(startDate, 7)
    const list = db.schedules.filter(s =>
      String(s.doctorId) === String(p.doctorId) && s.workDate >= startDate && s.workDate <= endDate
    ).map(s => Object.assign({}, s, { availableSlots: Math.max(0, s.totalSlots - s.bookedSlots) }))
      .sort((a, b) => (a.workDate + a.startTime).localeCompare(b.workDate + b.startTime))
    return ok(list)
  }

  // A11 创建挂号单（演示层做了号源校验与回退，真实防超卖由后端事务完成）
  if (path === '/registrations' && method === 'POST') {
    const patient = db.patients.find(x => x.id === Number(p.patientId))
    if (!patient || patient.userId !== db.user.id) return fail(400, '就诊人不属于当前用户')
    const schedule = db.schedules.find(s => s.id === Number(p.scheduleId))
    if (!schedule) return fail(404, '号源不存在')
    if (schedule.status !== 'OPEN' || schedule.bookedSlots >= schedule.totalSlots) return fail(409, '号源已满')
    const dup = db.registrations.some(r =>
      r.patientId === patient.id && r.doctorId === schedule.doctorId &&
      (r.status === 'PENDING_PAY' || r.status === 'BOOKED' || r.status === 'WAITING' || r.status === 'CALLING' || r.status === 'IN_CONSULT') &&
      db.schedules.some(s => s.id === r.scheduleId && s.workDate === schedule.workDate))
    if (dup) return fail(409, '该就诊人当天已预约该医生')
    schedule.bookedSlots += 1
    db.counters.reg += 1
    const regId = db.counters.reg
    const doctor = db.doctors.find(d => d.id === schedule.doctorId) || {}
    const reg = {
      regId, regNo: 'REG' + util.today().replace(/-/g, '') + String(regId).slice(-4).padStart(4, '0'),
      userId: db.user.id, patientId: patient.id, doctorId: schedule.doctorId,
      departmentId: schedule.departmentId, scheduleId: schedule.id,
      slotTime: p.slotTime, queueNo: null, status: 'PENDING_PAY', payStatus: 'UNPAID',
      amount: util.feeByTitle(doctor.title),
      expireTime: util.formatTime(new Date(Date.now() + 15 * 60 * 1000)),
      createTime: now(), cancelTime: null
    }
    db.registrations.push(reg)
    writeDb(db)
    return ok({ regId, regNo: reg.regNo, status: 'PENDING_PAY', payStatus: 'UNPAID', amount: reg.amount, expireTime: reg.expireTime })
  }

  // A12 我的挂号单
  if (path === '/registrations' && method === 'GET') {
    let list = db.registrations.filter(r => r.userId === db.user.id)
    if (p.status) {
      const wanted = String(p.status).split(',')
      list = list.filter(r => wanted.indexOf(r.status) >= 0)
    }
    list = list.map(r => decorateReg(db, r)).sort((a, b) => b.createTime.localeCompare(a.createTime))
    return ok(paginate(list, p))
  }

  // A14 退号
  m = path.match(/^\/registrations\/(\d+)\/cancel$/)
  if (m && method === 'POST') {
    const reg = db.registrations.find(r => r.regId === Number(m[1]) && r.userId === db.user.id)
    if (!reg) return fail(404, '挂号单不存在')
    if (['PENDING_PAY', 'BOOKED', 'WAITING'].indexOf(reg.status) < 0) return fail(409, '当前状态不可退号')
    const schedule = db.schedules.find(s => s.id === reg.scheduleId)
    if (schedule) schedule.bookedSlots = Math.max(0, schedule.bookedSlots - 1)
    reg.status = 'CANCELLED'
    reg.cancelTime = now()
    if (reg.payStatus === 'PAID') reg.payStatus = 'REFUNDED'
    writeDb(db)
    return ok({ success: true, status: 'CANCELLED' })
  }

  // A13 挂号单详情
  m = path.match(/^\/registrations\/(\d+)$/)
  if (m && method === 'GET') {
    const reg = db.registrations.find(r => r.regId === Number(m[1]))
    if (!reg) return fail(404, '挂号单不存在')
    if (reg.userId !== db.user.id) return fail(403, '无权查看该挂号单')
    return ok(decorateReg(db, reg))
  }

  // A15 模拟支付（幂等）
  if (path === '/payments' && method === 'POST') {
    const reg = db.registrations.find(r => r.regId === Number(p.regId) && r.userId === db.user.id)
    if (!reg) return fail(404, '挂号单不存在')
    const exist = db.payments.find(x => x.regId === reg.regId)
    if (exist) return ok(exist)
    if (reg.status === 'CANCELLED' || reg.status === 'COMPLETED') return fail(409, '订单已取消或已完成')
    if (util.secondsLeft(reg.expireTime) <= 0) return fail(409, '订单已过期，请重新预约')
    db.counters.pay += 1
    const payment = {
      payId: db.counters.pay, payNo: 'PAY' + util.today().replace(/-/g, '') + String(db.counters.pay).padStart(4, '0'),
      regId: reg.regId, userId: db.user.id, amount: reg.amount, payMethod: 'MOCK',
      payStatus: 'PAID', payTime: now()
    }
    db.payments.push(payment)
    reg.payStatus = 'PAID'
    reg.status = 'BOOKED'
    const peers = db.registrations.filter(r => r.doctorId === reg.doctorId && r.payStatus === 'PAID' && r.queueNo)
    reg.queueNo = peers.length + 1
    writeDb(db)
    return ok(payment)
  }

  // A16/A17 报告
  if (path === '/reports' && method === 'GET') {
    let list = db.reports.filter(r => r.userId === db.user.id)
    if (p.patientId) {
      const regIds = db.registrations.filter(r => r.patientId === Number(p.patientId)).map(r => r.regId)
      list = list.filter(r => regIds.indexOf(r.regId) >= 0)
    }
    list = list.sort((a, b) => String(b.reportTime || '').localeCompare(String(a.reportTime || '')))
    return ok(paginate(list, p))
  }
  m = path.match(/^\/reports\/(\d+)$/)
  if (m && method === 'GET') {
    const report = db.reports.find(r => r.reportId === Number(m[1]) && r.userId === db.user.id)
    if (!report) return fail(404, '报告不存在')
    return ok(Object.assign({}, report))
  }

  // 扩展：消息
  if (path === '/messages' && method === 'GET') {
    const list = db.messages.slice().sort((a, b) => b.id - a.id)
    return ok(paginate(list, p))
  }
  m = path.match(/^\/messages\/(\d+)\/read$/)
  if (m && method === 'PUT') {
    const msg = db.messages.find(x => x.id === Number(m[1]))
    if (msg) { msg.isRead = true; writeDb(db) }
    return ok({ success: true })
  }

  // 扩展：就诊记录
  if (path === '/records' && method === 'GET') {
    const list = db.records.slice().sort((a, b) => String(b.visitDate).localeCompare(String(a.visitDate)))
    return ok(paginate(list, p))
  }

  // B4 演示：接诊队列（真实环境患者端无权调用，页面已做失败静默处理）
  if (path === '/admin/queue' && method === 'GET') {
    const list = db.registrations.filter(r =>
      r.payStatus === 'PAID' && (!p.doctorId || r.doctorId === Number(p.doctorId)) &&
      (!p.workDate || decorateReg(db, r).workDate === p.workDate)
    ).map(r => decorateReg(db, r)).map((r, i) => Object.assign({}, r, { queueNo: r.queueNo || i + 1 }))
      .sort((a, b) => a.slotTime.localeCompare(b.slotTime))
    return ok(list)
  }

  // B5 演示：入队/叫号/过号/接诊/完成。完成时顺带生成病历与报告，补齐医生端缺失的流程。
  if (path === '/admin/queue/call' && method === 'POST') {
    const reg = db.registrations.find(r => r.regId === Number(p.regId))
    if (!reg) return fail(404, '挂号单不存在')
    const actions = ['WAITING', 'CALL', 'SKIP', 'START', 'FINISH']
    if (actions.indexOf(p.action) < 0) return fail(400, '操作类型不合法')
    // 已完成时重复点击不再写消息和结果，保持幂等
    if (p.action === 'FINISH' && reg.status === 'COMPLETED') {
      return ok({ regId: reg.regId, status: reg.status, queueNo: reg.queueNo, currentNo: reg.queueNo || 0, repeated: true })
    }
    if (p.action === 'WAITING') {
      reg.status = 'WAITING'
      if (!reg.queueNo) {
        const peers = db.registrations.filter(r => r.doctorId === reg.doctorId && r.payStatus === 'PAID' && r.queueNo && r.regId !== reg.regId)
        reg.queueNo = peers.length + 1
      }
    }
    if (p.action === 'CALL') reg.status = 'CALLING'
    if (p.action === 'SKIP') reg.status = 'WAITING'
    if (p.action === 'START') reg.status = 'IN_CONSULT'
    if (p.action === 'FINISH') reg.status = 'COMPLETED'
    const text = { WAITING: '已进入候诊队列', CALL: '请到诊室就诊', SKIP: '已过号，请等待重新叫号', START: '正在接诊', FINISH: '就诊已完成' }[p.action]
    addMessage(db, p.action === 'FINISH' ? 'NOTICE' : 'CALL', p.action === 'FINISH' ? '就诊完成' : '叫号提醒', text, reg.regId)
    let result = null
    if (p.action === 'FINISH') result = buildVisitResult(db, reg)
    writeDb(db)
    emit({
      type: p.action === 'CALL' ? 'CALL' : p.action === 'SKIP' ? 'SKIP' : 'QUEUE_UPDATE',
      departmentId: reg.departmentId, doctorId: reg.doctorId,
      currentNo: reg.queueNo || 0, myQueueNo: reg.queueNo || 0,
      regId: reg.regId, message: text, timestamp: now()
    })
    return ok({ regId: reg.regId, status: reg.status, queueNo: reg.queueNo, currentNo: reg.queueNo || 0, result })
  }

  // B6 演示：医生书写病历（患者端通过 /records 读取）
  if (path === '/admin/records' && method === 'POST') {
    const reg = db.registrations.find(r => r.regId === Number(p.regId))
    if (!reg) return fail(404, '挂号单不存在')
    const doctor = db.doctors.find(d => d.id === reg.doctorId) || {}
    const dept = db.departments.find(d => d.id === reg.departmentId) || {}
    const maxId = db.records.reduce((m, x) => Math.max(m, x.recordId), 0)
    db.counters.record = Math.max(db.counters.record || 0, maxId) + 1
    const recordId = db.counters.record
    db.records.push({
      recordId, regId: reg.regId,
      doctorName: doctor.name || '', departmentName: dept.name || '',
      visitDate: decorateReg(db, reg).workDate || util.today(),
      diagnosis: p.diagnosis || '演示诊断',
      chiefComplaint: p.chiefComplaint || '', advice: p.advice || '',
      prescription: p.prescription || '', createTime: now()
    })
    writeDb(db)
    return ok({ recordId })
  }

  // B7 演示：医生上传检验/影像报告（患者端通过 /reports 读取）
  if (path === '/admin/reports' && method === 'POST') {
    const reg = db.registrations.find(r => r.regId === Number(p.regId))
    if (!reg) return fail(404, '挂号单不存在')
    const reportType = ['LAB', 'IMAGING'].indexOf(p.reportType) >= 0 ? p.reportType : 'LAB'
    const status = p.status === 'PENDING' ? 'PENDING' : 'READY'
    const reportId = ++db.counters.report
    const report = {
      reportId,
      reportNo: 'RPT' + util.today().replace(/-/g, '') + String(reportId).slice(-4).padStart(4, '0'),
      regId: reg.regId, userId: db.user.id, reportType,
      title: p.title || (reportType === 'LAB' ? '检验报告' : '影像报告'),
      summary: p.summary || '模拟生成的报告结论。', fileUrl: p.fileUrl || '',
      status, reportTime: status === 'READY' ? now() : null,
      doctorName: (db.doctors.find(d => d.id === reg.doctorId) || {}).name || ''
    }
    db.reports.push(report)
    if (status === 'READY') addMessage(db, 'REPORT', '检验报告已出具', report.title + '已出具，可在报告中心查看。', reportId)
    writeDb(db)
    return ok({ reportId })
  }

  // 演示数据重置：一键回到初始状态，方便反复测试
  if (path === '/admin/reset' && method === 'POST') {
    try { wx.removeStorageSync(KEY) } catch (e) {}
    const fresh = seedDb()
    try { wx.setStorageSync(KEY, fresh) } catch (e) {}
    return ok({ success: true })
  }

  return fail(404, '接口不存在：' + method + ' ' + path)
}

function dispatch(options) {
  const db = readDb()
  const path = String(options.url || '').split('?')[0]
  const method = String(options.method || 'GET').toUpperCase()
  const params = Object.assign({}, parseQuery(options.url || ''), options.data || {})
  return delay(180).then(() => route(db, path, method, params))
}

module.exports = { dispatch, subscribe, seedDb, readDb }
