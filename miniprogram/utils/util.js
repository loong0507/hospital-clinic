// 通用工具：时间、枚举文案、金额。保持与接口字段字典的字符串枚举一致。

const pad = n => (n < 10 ? '0' + n : '' + n)

const formatTime = date => {
  const d = date instanceof Date ? date : new Date(date)
  return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-') +
    ' ' + [pad(d.getHours()), pad(d.getMinutes()), pad(d.getSeconds())].join(':')
}

const dateOnly = date => {
  const d = date instanceof Date ? date : new Date(date)
  return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
}

const today = () => dateOnly(new Date())

// yyyy-MM-dd 加 n 天，避免 iOS 对 '-' 日期解析的兼容问题
const addDays = (dateStr, n) => {
  const parts = dateStr.split('-')
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
  d.setDate(d.getDate() + n)
  return dateOnly(d)
}

const weekday = dateStr => {
  const parts = dateStr.split('-')
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
  return '周' + ['日', '一', '二', '三', '四', '五', '六'][d.getDay()]
}

const shortDate = dateStr => dateStr ? dateStr.slice(5).replace('-', '/') : ''

const maskIdentity = value => {
  const s = String(value || '')
  if (s.length <= 4) return s
  return s.slice(0, 4) + '****' + s.slice(-2)
}

const money = value => Number(value || 0).toFixed(2)

const REG_STATUS = {
  PENDING_PAY: '待支付',
  BOOKED: '已预约',
  WAITING: '候诊中',
  CALLING: '叫号中',
  IN_CONSULT: '就诊中',
  COMPLETED: '已完成',
  CANCELLED: '已退号'
}

const regStatusText = status => REG_STATUS[status] || status || '未知'

const regStatusClass = status => 'tag-' + (status || 'default').toLowerCase().replace(/_/g, '-')

const PAY_STATUS = { UNPAID: '未支付', PAID: '已支付', REFUNDED: '已退款' }
const payStatusText = status => PAY_STATUS[status] || status || '—'

const RELATION = { self: '本人', classmate: '同学', family: '家属' }
const relationText = value => RELATION[value] || value || '—'

const ROLE = { student: '学生', teacher: '教师', staff: '教职工' }
const roleText = value => ROLE[value] || value || '未绑定'

const REPORT_TYPE = { LAB: '检验', IMAGING: '影像' }
const reportTypeText = value => REPORT_TYPE[value] || value || '其他'

const MESSAGE_TYPE = { CALL: '叫号', REPORT: '报告', PAYMENT: '缴费', NOTICE: '公告' }
const messageTypeText = value => MESSAGE_TYPE[value] || value || '通知'

const PERIOD = { AM: '上午', PM: '下午' }
const periodText = value => PERIOD[value] || value || ''

// 挂号费演示规则：必须和后端 registration/views.py 的 FEE_BY_TITLE 保持一致。
// 用精确映射，避免「副主任」被 indexOf('主任') 先匹配成主任医师的价格。
const FEE_BY_TITLE = { '主任医师': 10, '副主任医师': 5, '主治医师': 0.01 }
const feeByTitle = title => FEE_BY_TITLE[title] || 15

// 返回剩余秒数，兼容 iOS：先把 '-' 换成 '/'
const secondsLeft = expireTime => {
  if (!expireTime) return 0
  const target = new Date(String(expireTime).replace(/-/g, '/')).getTime()
  if (isNaN(target)) return 0
  return Math.max(0, Math.floor((target - Date.now()) / 1000))
}

const countdownText = expireTime => {
  const s = secondsLeft(expireTime)
  return pad(Math.floor(s / 60)) + ':' + pad(s % 60)
}

module.exports = {
  pad, formatTime, dateOnly, today, addDays, weekday, shortDate,
  maskIdentity, money, regStatusText, regStatusClass, payStatusText,
  relationText, roleText, reportTypeText, messageTypeText, periodText,
  feeByTitle, secondsLeft, countdownText
}
