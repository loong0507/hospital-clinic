// P11 个人中心（A3）
const api = require('../../utils/request')
const config = require('../../utils/config')
const util = require('../../utils/util')
const app = getApp()

Page({
  data: {
    profile: null,
    initial: '校',
    roleText: '',
    isMock: config.useMock,
    stats: { registrations: 0, reports: 0, unread: 0 }
  },

  onShow() {
    if (!getApp().ensureBound()) return
    this.load()
  },

  load() {
    const self = this
    api.get('/user/profile', {}, { silent: true }).then(profile => {
      self.setData({
        profile,
        initial: (profile.name || '校').slice(0, 1),
        roleText: util.roleText(profile.role)
      })
      app.globalData.profile = profile
    }).catch(() => {})
    Promise.all([
      api.get('/registrations', { page: 1, pageSize: 1 }, { silent: true }).catch(() => ({ total: 0 })),
      api.get('/reports', { page: 1, pageSize: 1 }, { silent: true }).catch(() => ({ total: 0 })),
      api.get('/messages', { page: 1, pageSize: 50 }, { silent: true }).catch(() => ({ list: [] }))
    ]).then(([regs, reports, messages]) => {
      self.setData({
        stats: {
          registrations: regs.total || 0,
          reports: reports.total || 0,
          unread: (messages.list || []).filter(x => !x.isRead).length
        }
      })
    })
  },

  go(e) {
    const url = e.currentTarget.dataset.url
    if (url.indexOf('/pages/registration/list') === 0 || url.indexOf('/pages/message/list') === 0 || url.indexOf('/pages/index/index') === 0) {
      wx.switchTab({ url })
    } else {
      wx.navigateTo({ url })
    }
  },

  onLogout() {
    const self = this
    wx.showModal({
      title: '退出登录',
      content: '退出后需重新微信登录，确认继续？',
      success(res) {
        if (!res.confirm) return
        app.clearLogin()
        wx.reLaunch({ url: '/pages/login/login' })
      }
    })
  }
})
