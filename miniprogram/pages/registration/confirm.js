// P6 确认挂号（A4、A11）
const api = require('../../utils/request')
const util = require('../../utils/util')

Page({
  data: {
    doctorId: null,
    departmentId: null,
    doctorName: '',
    title: '',
    scheduleId: null,
    slotTime: '',
    label: '',
    amount: 15,
    patients: [],
    patientId: null,
    submitting: false
  },

  onLoad(options) {
    const decode = value => {
      try { return decodeURIComponent(value || '') } catch (e) { return value || '' }
    }
    const title = decode(options.title)
    this.setData({
      doctorId: Number(options.doctorId),
      departmentId: Number(options.departmentId),
      doctorName: decode(options.doctorName) || '接诊医生',
      title,
      scheduleId: Number(options.scheduleId),
      slotTime: decode(options.slotTime),
      label: decode(options.label),
      amount: util.feeByTitle(title)
    })
  },

  // 每次页面显示都重新拉取就诊人：从就诊人管理页返回时能立即看到新增的人
  onShow() {
    this.loadPatients()
  },

  loadPatients() {
    const self = this
    api.get('/patients', {}, { silent: true }).then(res => {
      const list = res.list || []
      const app = getApp()
      // 刚从就诊人管理页添加成功带回的 id：优先自动选中
      const pending = app.globalData.pendingPatientId
      if (pending && list.some(p => p.id === pending)) {
        app.globalData.pendingPatientId = null
        self.setData({ patients: list, patientId: pending })
        return
      }
      // 否则保留上一次选择（若仍在列表中），避免每次显示都被重置
      const current = self.data.patientId
      const keep = current && list.some(p => p.id === current) ? current : null
      const def = keep || (list.find(p => p.isDefault) || list[0])
      self.setData({ patients: list, patientId: def ? def.id : null })
    }).catch(() => {})
  },

  onSelectPatient(e) {
    this.setData({ patientId: Number(e.currentTarget.dataset.id) })
  },

  goPatients() {
    wx.navigateTo({ url: '/pages/patient/list?from=confirm' })
  },

  onSubmit() {
    if (!this.data.patientId) {
      wx.showToast({ title: '请先选择就诊人', icon: 'none' })
      return
    }
    if (this.data.submitting) return
    const self = this
    this.setData({ submitting: true })
    api.post('/registrations', {
      patientId: this.data.patientId,
      scheduleId: this.data.scheduleId,
      slotTime: this.data.slotTime
    }, { silent: true }).then(reg => {
      wx.redirectTo({
        url: '/pages/payment/pay?regId=' + reg.regId + '&amount=' + reg.amount +
          '&expireTime=' + encodeURIComponent(reg.expireTime) + '&regNo=' + reg.regNo
      })
    }).catch(err => {
      wx.showToast({ title: (err && err.message) || '挂号失败，请重试', icon: 'none' })
      self.setData({ submitting: false })
      // 号源冲突时退回重新选择
      if (err && err.code === 409) {
        setTimeout(() => wx.navigateBack(), 1200)
      }
    })
  }
})
