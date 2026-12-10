// P7 模拟支付（A15）
const api = require('../../utils/request')
const util = require('../../utils/util')

Page({
  data: {
    regId: null,
    regNo: '',
    amount: '0.00',
    expireTime: '',
    countdown: '--:--',
    expired: false,
    paid: false,
    payNo: '',
    loading: true
  },

  onLoad(options) {
    const regId = Number(options.regId)
    this.setData({
      regId,
      regNo: options.regNo || '',
      amount: util.money(options.amount),
      expireTime: options.expireTime || ''
    })
    this.loadOrder()
    this.timer = setInterval(() => this.updateCountdown(), 1000)
    this.updateCountdown()
  },

  onUnload() {
    if (this.timer) clearInterval(this.timer)
  },

  updateCountdown() {
    const left = util.secondsLeft(this.data.expireTime)
    this.setData({ countdown: util.countdownText(this.data.expireTime), expired: left <= 0 })
  },

  loadOrder() {
    const self = this
    api.get('/registrations/' + this.data.regId, {}, { silent: true }).then(reg => {
      self.setData({
        regNo: reg.regNo,
        amount: util.money(reg.amount),
        expireTime: reg.expireTime,
        paid: reg.payStatus === 'PAID',
        loading: false
      })
      self.updateCountdown()
    }).catch(() => self.setData({ loading: false }))
  },

  onPay() {
    if (this.data.paid || this.data.expired) return
    const self = this
    api.post('/payments', { regId: this.data.regId, payMethod: 'MOCK' }, { showLoading: true }).then(pay => {
      self.setData({ paid: true, payNo: pay.payNo, amount: util.money(pay.amount) })
      wx.showToast({ title: '模拟支付成功', icon: 'success' })
    }).catch(() => {})
  },

  goList() {
    wx.switchTab({ url: '/pages/registration/list' })
  },

  goQueue() {
    wx.navigateTo({ url: '/pages/queue/waiting?regId=' + this.data.regId })
  },

  goHome() {
    wx.switchTab({ url: '/pages/index/index' })
  }
})
