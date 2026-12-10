// P8 我的预约（A12、A13、A14）
const api = require('../../utils/request')
const util = require('../../utils/util')

Page({
  data: {
    tabs: [
      { key: 'ALL', label: '全部' },
      { key: 'PENDING_PAY', label: '待支付' },
      { key: 'BOOKED', label: '已预约' },
      { key: 'WAITING,CALLING,IN_CONSULT', label: '候诊中' },
      { key: 'COMPLETED', label: '已完成' }
    ],
    activeTab: 'ALL',
    list: [],
    loading: true,
    detail: null,
    showDetail: false
  },

  onShow() {
    if (!getApp().ensureBound()) return
    this.load()
  },

  onPullDownRefresh() {
    const self = this
    this.load().then(() => wx.stopPullDownRefresh())
  },

  onTabChange(e) {
    this.setData({ activeTab: e.currentTarget.dataset.key })
    this.load()
  },

  load() {
    const self = this
    const status = this.data.activeTab === 'ALL' ? '' : this.data.activeTab
    return api.get('/registrations', { status, page: 1, pageSize: 50 }, { silent: true }).then(res => {
      const list = (res.list || []).map(r => Object.assign({}, r, {
        statusText: util.regStatusText(r.status),
        statusClass: util.regStatusClass(r.status),
        payStatusText: util.payStatusText(r.payStatus),
        amountText: util.money(r.amount),
        canCancel: ['PENDING_PAY', 'BOOKED', 'WAITING'].indexOf(r.status) >= 0
      }))
      self.setData({ list, loading: false })
      return list
    }).catch(() => self.setData({ loading: false }))
  },

  onPay(e) {
    wx.navigateTo({ url: '/pages/payment/pay?regId=' + e.currentTarget.dataset.id })
  },

  onQueue(e) {
    wx.navigateTo({ url: '/pages/queue/waiting?regId=' + e.currentTarget.dataset.id })
  },

  onCancel(e) {
    const id = e.currentTarget.dataset.id
    const self = this
    wx.showModal({
      title: '确认退号',
      content: '退号后号源将释放，已支付费用会标记为已退款（模拟）。',
      success(res) {
        if (!res.confirm) return
        api.post('/registrations/' + id + '/cancel', {}, { showLoading: true }).then(() => {
          wx.showToast({ title: '退号成功', icon: 'success' })
          self.load()
        }).catch(() => {})
      }
    })
  },

  onDetail(e) {
    const id = e.currentTarget.dataset.id
    const self = this
    api.get('/registrations/' + id, {}, { showLoading: true }).then(reg => {
      self.setData({
        detail: Object.assign({}, reg, {
          statusText: util.regStatusText(reg.status),
          payStatusText: util.payStatusText(reg.payStatus),
          amountText: util.money(reg.amount)
        }),
        showDetail: true
      })
    }).catch(() => {})
  },

  hideDetail() {
    this.setData({ showDetail: false })
  },

  noop() {},

  goBooking() {
    wx.navigateTo({ url: '/pages/departments/departments' })
  }
})
