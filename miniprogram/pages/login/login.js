// P1 登录 / 绑定页（A1、A2）
const api = require('../../utils/request')
const config = require('../../utils/config')
const app = getApp()

Page({
  data: {
    stepBind: false,
    isMock: config.useMock,
    roles: ['学生', '教师', '教职工'],
    roleValues: ['student', 'teacher', 'staff'],
    roleIndex: 0,
    form: { role: 'student', identityNo: '', name: '', phone: '' }
  },

  onLoad(options) {
    if (options && options.bind === '1') this.setData({ stepBind: true })
  },

  // 演示模式专用：wx.login 的 code 是一次性的、每次都变，mock 后端把它直接当 openid
  // 会导致每次登录都是新用户。给设备生成一个固定 code，保证同设备命中同一用户。
  // 真实后端模式不用这个——直接用微信返回的真实 code，后端换出真实 openid，
  // 同一个微信号永远是同一个用户，换微信号就是另一个用户。
  stableCode() {
    let code = wx.getStorageSync(config.storage.deviceCode)
    if (!code) {
      code = 'dev-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10)
      wx.setStorageSync(config.storage.deviceCode, code)
    }
    return code
  },

  onWxLogin() {
    const self = this
    wx.login({
      success(res) {
        if (config.useMock) {
          self.doLogin(self.stableCode())
        } else if (res.code) {
          // 真实 code → 后端 jscode2session 换 openid（按微信号识别身份）
          self.doLogin(res.code)
        } else {
          wx.showToast({ title: '微信登录失败，请重试', icon: 'none' })
        }
      },
      fail() {
        if (config.useMock) {
          self.doLogin(self.stableCode())
        } else {
          wx.showToast({ title: '微信登录失败，请登录开发者工具后重试', icon: 'none' })
        }
      }
    })
  },

  onDemoLogin() {
    this.doLogin('demo-code')
  },

  doLogin(code) {
    const self = this
    api.post('/auth/login', { code }, { showLoading: true }).then(res => {
      wx.setStorageSync(config.storage.token, res.token)
      wx.setStorageSync(config.storage.userId, res.userId)
      // 立即落盘绑定状态，守卫据此拦截未绑定用户跳过注册环节
      wx.setStorageSync(config.storage.isBound, !!res.isBound)
      if (!res.isBound) {
        self.setData({ stepBind: true })
      } else {
        // 本次会话刚拿到 token，onLaunch 早已跑过，这里补启全局叫号监听
        app.startCallWatcher()
        wx.switchTab({ url: '/pages/index/index' })
      }
      // 后台刷新完整资料（头像、昵称等），不阻塞页面跳转
      app.loadProfile()
    }).catch(() => {})
  },

  onRoleChange(e) {
    const index = Number(e.detail.value)
    this.setData({ roleIndex: index, 'form.role': this.data.roleValues[index] })
  },

  onInput(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ ['form.' + field]: e.detail.value })
  },

  onBind() {
    const form = this.data.form
    if (!form.identityNo || !form.name) {
      wx.showToast({ title: '请填写学号/工号和姓名', icon: 'none' })
      return
    }
    const self = this
    api.post('/auth/bind', form, { showLoading: true }).then(() => {
      // 绑定成功，立刻把状态置为已绑定，再跳首页，避免守卫误判
      wx.setStorageSync(config.storage.isBound, true)
      app.startCallWatcher()
      app.loadProfile()
      wx.switchTab({ url: '/pages/index/index' })
    }).catch(() => {})
  }
})
