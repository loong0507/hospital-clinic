// P10 消息列表（扩展接口 /messages）
const api = require('../../utils/request')
const util = require('../../utils/util')

Page({
  data: {
    tabs: [
      { key: 'ALL', label: '全部' },
      { key: 'CALL', label: '叫号' },
      { key: 'REPORT', label: '报告' },
      { key: 'PAYMENT', label: '缴费' },
      { key: 'NOTICE', label: '公告' }
    ],
    activeTab: 'ALL',
    list: [],
    loading: true
  },

  onShow() {
    const app = getApp()
    if (!app.ensureBound()) return
    // 首页公告入口带来的标签偏好（switchTab 不能带 query，用 globalData 传递）
    if (app.globalData.messageTab) {
      this.setData({ activeTab: app.globalData.messageTab })
      app.globalData.messageTab = ''
    }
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
    return api.get('/messages', { page: 1, pageSize: 50 }, { silent: true }).then(res => {
      let list = res.list || []
      if (this.data.activeTab !== 'ALL') list = list.filter(x => x.type === this.data.activeTab)
      self.setData({
        list: list.map(x => Object.assign({}, x, {
          typeText: util.messageTypeText(x.type),
          timeText: x.createTime || ''
        })),
        loading: false
      })
    }).catch(() => self.setData({ loading: false }))
  },

  onItemTap(e) {
    const id = Number(e.currentTarget.dataset.id)
    const item = this.data.list.find(x => x.id === id)
    if (!item) return
    if (!item.isRead) {
      api.put('/messages/' + id + '/read', {}, { silent: true }).then(() => this.load()).catch(() => {})
    }
    const self = this
    wx.showModal({
      title: item.title,
      content: item.content,
      showCancel: false,
      success() {
        if (item.type === 'CALL' && item.relatedId) {
          wx.navigateTo({ url: '/pages/queue/waiting?regId=' + item.relatedId })
        } else if (item.type === 'REPORT' && item.relatedId) {
          wx.navigateTo({ url: '/pages/report/detail?id=' + item.relatedId })
        } else if (item.type === 'PAYMENT' && item.relatedId) {
          wx.navigateTo({ url: '/pages/payment/pay?regId=' + item.relatedId })
        }
      }
    })
  },

  goHome() {
    wx.switchTab({ url: '/pages/index/index' })
  }
})
