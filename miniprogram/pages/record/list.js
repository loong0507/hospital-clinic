// P15 就诊记录（扩展接口 /records）
const api = require('../../utils/request')

Page({
  data: {
    list: [],
    loading: true,
    current: null,
    showDetail: false
  },

  onShow() {
    this.load()
  },

  onPullDownRefresh() {
    const self = this
    this.load().then(() => wx.stopPullDownRefresh())
  },

  load() {
    const self = this
    return api.get('/records', { page: 1, pageSize: 50 }, { silent: true }).then(res => {
      self.setData({ list: res.list || [], loading: false })
    }).catch(() => self.setData({ loading: false }))
  },

  onItemTap(e) {
    const id = Number(e.currentTarget.dataset.id)
    const item = this.data.list.find(x => x.recordId === id)
    if (item) this.setData({ current: item, showDetail: true })
  },

  hideDetail() {
    this.setData({ showDetail: false })
  },

  noop() {},

  goHome() {
    wx.switchTab({ url: '/pages/index/index' })
  }
})
