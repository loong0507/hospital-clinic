// P5 号源选择（A10）
const api = require('../../utils/request')
const util = require('../../utils/util')

Page({
  data: {
    doctorId: null,
    departmentId: null,
    doctorName: '',
    initial: '医',
    title: '',
    amount: 15,
    dates: [],
    activeDate: '',
    groups: [],
    expandedId: null,
    slots: [],
    selected: null,
    loading: true
  },

  onLoad(options) {
    const doctorId = Number(options.doctorId)
    const startDate = util.today()
    const dates = []
    for (let i = 0; i < 7; i++) {
      const date = util.addDays(startDate, i)
      dates.push({ date, label: i === 0 ? '今天' : i === 1 ? '明天' : util.shortDate(date), week: util.weekday(date) })
    }
    let doctorName = ''
    let title = ''
    try {
      doctorName = decodeURIComponent(options.doctorName || '')
      title = decodeURIComponent(options.title || '')
    } catch (e) {}
    this.setData({
      doctorId,
      departmentId: Number(options.departmentId) || 0,
      doctorName: doctorName || '接诊医生',
      initial: (doctorName || '医').slice(0, 1),
      title,
      amount: util.feeByTitle(title),
      dates,
      activeDate: startDate
    })
    this.loadSchedules()
  },

  onPullDownRefresh() {
    const self = this
    this.loadSchedules().then(() => wx.stopPullDownRefresh())
  },

  loadSchedules() {
    const self = this
    return api.get('/schedules', {
      doctorId: this.data.doctorId,
      startDate: util.today(),
      endDate: util.addDays(util.today(), 6)
    }, { silent: true }).then(list => {
      self.setData({ schedules: list || [], loading: false })
      self.buildGroups()
    }).catch(() => self.setData({ loading: false }))
  },

  buildGroups() {
    const date = this.data.activeDate
    const items = (this.data.schedules || []).filter(s => s.workDate === date)
    const groups = [
      { period: 'AM', label: '上午', items: items.filter(s => s.period === 'AM') },
      { period: 'PM', label: '下午', items: items.filter(s => s.period === 'PM') }
    ]
    this.setData({ groups, expandedId: null, slots: [], selected: null })
  },

  onDateChange(e) {
    this.setData({ activeDate: e.currentTarget.dataset.date })
    this.buildGroups()
  },

  toMinutes(time) {
    const parts = String(time || '00:00:00').split(':')
    return Number(parts[0]) * 60 + Number(parts[1])
  },

  toTime(minutes) {
    return util.pad(Math.floor(minutes / 60)) + ':' + util.pad(minutes % 60) + ':00'
  },

  onScheduleTap(e) {
    const id = Number(e.currentTarget.dataset.id)
    if (this.data.expandedId === id) {
      this.setData({ expandedId: null, slots: [] })
      return
    }
    const schedule = (this.data.schedules || []).find(s => s.id === id)
    if (!schedule) return
    if (schedule.status !== 'OPEN' || schedule.availableSlots <= 0) {
      wx.showToast({ title: '该时段号源已满', icon: 'none' })
      return
    }
    const slots = []
    for (let t = this.toMinutes(schedule.startTime); t < this.toMinutes(schedule.endTime) && slots.length < 20; t += 30) {
      slots.push({ time: this.toTime(t), label: this.toTime(t).slice(0, 5) })
    }
    this.setData({ expandedId: id, slots, selected: null })
  },

  onSlotTap(e) {
    const item = e.currentTarget.dataset.item
    const schedule = (this.data.schedules || []).find(s => s.id === this.data.expandedId)
    if (!schedule) return
    const slots = this.data.slots.map(s => Object.assign({}, s, { selected: s.time === item.time }))
    this.setData({
      slots,
      selected: {
        scheduleId: schedule.id,
        slotTime: this.data.activeDate + ' ' + item.time,
        label: util.periodText(schedule.period) + ' ' + item.label,
        workDate: this.data.activeDate
      }
    })
  },

  onNext() {
    const selected = this.data.selected
    if (!selected) {
      wx.showToast({ title: '请选择就诊时段', icon: 'none' })
      return
    }
    wx.navigateTo({
      url: '/pages/registration/confirm?doctorId=' + this.data.doctorId +
        '&departmentId=' + this.data.departmentId +
        '&doctorName=' + encodeURIComponent(this.data.doctorName) +
        '&title=' + encodeURIComponent(this.data.title) +
        '&scheduleId=' + selected.scheduleId +
        '&slotTime=' + encodeURIComponent(selected.slotTime) +
        '&label=' + encodeURIComponent(selected.label)
    })
  }
})
