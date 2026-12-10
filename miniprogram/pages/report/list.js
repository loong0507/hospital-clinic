// P13 报告中心（A16）
const api = require('../../utils/request')
const util = require('../../utils/util')

Page({
  data: {
    tabs: [
      { key: 'ALL', label: '全部' },
      { key: 'LAB', label: '检验' },
      { key: 'IMAGING', label: '影像' },
      { key: 'PENDING', label: '待出报告' }
    ],
    activeTab: 'ALL',
    list: [],
    loading: true
  },

  onShow() {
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
    return api.get('/reports', { page: 1, pageSize: 50 }, { silent: true }).then(res => {
      let list = res.list || []
      const tab = this.data.activeTab
      if (tab === 'LAB' || tab === 'IMAGING') list = list.filter(x => x.reportType === tab)
      if (tab === 'PENDING') list = list.filter(x => x.status === 'PENDING')
      self.setData({
        list: list.map(x => Object.assign({}, x, {
          typeText: util.reportTypeText(x.reportType),
          statusText: x.status === 'READY' ? '已出报告' : '出具中',
          statusClass: x.status === 'READY' ? 'tag-ready' : 'tag-conflict'
        })),
        loading: false
      })
    }).catch(() => self.setData({ loading: false }))
  },

  onItemTap(e) {
    wx.navigateTo({ url: '/pages/report/detail?id=' + e.currentTarget.dataset.id })
  }
})
