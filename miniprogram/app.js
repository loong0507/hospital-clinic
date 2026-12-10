// app.js —— 校医院门诊服务（患者端）
const config = require('./utils/config')
const api = require('./utils/request')

// 全局叫号提醒：每 5 秒查一次「我有没有号正在 CALLING」。
// 监听放在 App 而不是候诊页，人停在任意页面都能收到；切到后台时暂停。
const CALL_POLL_MS = 5000

App({
  globalData: {
    profile: null,
    isBound: false,
    messageTab: '',
    // 预约挂号页 → 就诊人管理页：添加成功后自动返回并选中新就诊人
    pendingPatientId: null
  },

  onLaunch() {
    const token = wx.getStorageSync(config.storage.token)
    if (!token) {
      wx.reLaunch({ url: '/pages/login/login' })
      return
    }
    // 跨会话兜底：token 还在但用户没绑定身份，启动后直接回绑定页
    this.loadProfile().then(profile => {
      if (!profile || !profile.isBound) {
        wx.reLaunch({ url: '/pages/login/login?bind=1' })
        return
      }
      this.startCallWatcher()
    })
    this.startCallWatcher()
  },

  onShow() {
    // 从后台切回前台时恢复轮询（onHide 里已暂停）
    this.startCallWatcher()
  },

  onHide() {
    this.stopCallWatcher()
  },

  // ---- 全局叫号提醒 ----
  startCallWatcher() {
    // 不用 if (this._callTimer)：某些环境首个定时器 id 为 0，会被误判成未启动
    if (this._callTimer !== null && this._callTimer !== undefined) return
    const token = wx.getStorageSync(config.storage.token)
    const bound = wx.getStorageSync(config.storage.isBound)
    if (!token || bound !== true) return
    this._seenCalls = this._seenCalls || {}
    const self = this
    this._pollCallings()
    this._callTimer = setInterval(function () { self._pollCallings() }, CALL_POLL_MS)
  },

  stopCallWatcher() {
    if (this._callTimer !== null && this._callTimer !== undefined) {
      clearInterval(this._callTimer)
      this._callTimer = null
    }
  },

  _pollCallings(force) {
    const token = wx.getStorageSync(config.storage.token)
    const bound = wx.getStorageSync(config.storage.isBound)
    if (!token || bound !== true) {
      this.stopCallWatcher()
      return
    }
    // 弹窗未关时不弹第二个；force 用于点完模拟叫号后立即检查，绕过正在进行的轮询
    if (this._callModalOpen) return
    if (!force && this._callingInFlight) return
    this._callingInFlight = true
    const self = this
    api.get('/registrations', { status: 'CALLING', page: 1, pageSize: 50 }, { silent: true })
      .then(res => {
        const list = (res && res.list) || []
        const current = {}
        list.forEach(r => {
          const id = Number(r.regId)
          if (!id) return
          current[id] = true
          if (!self._seenCalls[id]) {
            // 只有真正弹了窗才算提醒过
            if (self._notifyCall(r)) self._seenCalls[id] = true
          }
        })
        // 号已不在 CALLING（完成/过号/退号）就移除标记，过号重叫还能再提醒一次
        Object.keys(self._seenCalls).forEach(k => {
          if (!current[k]) delete self._seenCalls[k]
        })
      })
      .catch(() => {})
      .then(() => { self._callingInFlight = false })
  },

  // 页面主动触发一次即时检查（演示模式点完模拟叫号用，不必等 5 秒轮询）
  checkCallNow() {
    this._pollCallings(true)
  },

  // 页面已经拿到挂号单数据时直接提醒，省掉一次网络往返
  notifyNow(reg) {
    if (!reg || this._callModalOpen) return
    const id = Number(reg.regId)
    if (!id || this._seenCalls[id]) return
    if (this._notifyCall(reg)) this._seenCalls[id] = true
  },

  // 过号后清掉该号的提醒标记，保证重新叫号时还能再弹一次
  clearCallSeen(regId) {
    if (regId) delete this._seenCalls[Number(regId)]
    else this._seenCalls = {}
  },

  // 重置演示数据后同步清掉提醒标记，否则重置后第一次叫号会被误判为已提醒
  resetCallState() {
    this._seenCalls = {}
    this._callModalOpen = false
    if (this._callModalTimer) {
      clearTimeout(this._callModalTimer)
      this._callModalTimer = null
    }
  },

  _notifyCall(r) {
    // 只要叫到我的号，任何页面都弹窗（包括正停在候诊页时）
    const parts = []
    if (r.departmentName) parts.push(r.departmentName)
    if (r.doctorName) parts.push(r.doctorName + '医生')
    if (r.patientName) parts.push(r.patientName)
    const no = r.queueNo ? ' · ' + r.queueNo + '号' : ''
    const content = '轮到您就诊了\n' + (parts.join(' · ') || '您预约的门诊') + no + '\n请尽快到诊室'
    const self = this
    this._callModalOpen = true
    // 兜底：弹窗若因切后台等原因没走 complete，30 秒后自动解锁，避免之后永不提醒
    if (this._callModalTimer) clearTimeout(this._callModalTimer)
    this._callModalTimer = setTimeout(function () { self._callModalOpen = false }, 30000)
    wx.showModal({
      title: '叫号提醒',
      content: content,
      cancelText: '知道了',
      confirmText: '去看候诊',
      confirmColor: '#168f86',
      success(res) {
        if (!res.confirm) return
        // 人已经在候诊页就不重复开同一个页面
        const pages = getCurrentPages()
        const top = pages[pages.length - 1]
        if (top && top.route === 'pages/queue/waiting' && top.data && String(top.data.regId) === String(r.regId)) return
        wx.navigateTo({
          url: '/pages/queue/waiting?regId=' + r.regId,
          fail() {
            wx.redirectTo({ url: '/pages/queue/waiting?regId=' + r.regId })
          }
        })
      },
      complete() {
        if (self._callModalTimer) clearTimeout(self._callModalTimer)
        self._callModalOpen = false
      }
    })
    return true // 已弹窗
  },

  // 业务页守卫：未登录、或已登录但没绑定身份，都不允许停留在业务页。
  // 用户点模拟器左上角「主页」按钮、或 switchTab 切 tab 时会触发页面 onShow，
  // 这里统一拦截并弹回绑定页。login 页自身不要调用，否则会自我循环。
  ensureBound() {
    const token = wx.getStorageSync(config.storage.token)
    if (!token) {
      wx.reLaunch({ url: '/pages/login/login' })
      return false
    }
    // 独立落盘的 isBound 是权威值：登录接口一返回就写入，不受 loadProfile 异步影响
    let bound = wx.getStorageSync(config.storage.isBound)
    if (typeof bound !== 'boolean') {
      const profile = this.globalData.profile || wx.getStorageSync(config.storage.profile)
      if (profile) bound = !!profile.isBound
    }
    if (bound === false) {
      wx.reLaunch({ url: '/pages/login/login?bind=1' })
      return false
    }
    return true
  },

  loadProfile() {
    const self = this
    return api.get('/user/profile', {}, { silent: true }).then(profile => {
      self.globalData.profile = profile
      self.globalData.isBound = !!profile.isBound
      try {
        wx.setStorageSync(config.storage.profile, profile)
        wx.setStorageSync(config.storage.isBound, !!profile.isBound)
      } catch (e) {}
      return profile
    }).catch(() => null)
  },

  clearLogin() {
    this.stopCallWatcher()
    this._seenCalls = {}
    wx.removeStorageSync(config.storage.token)
    wx.removeStorageSync(config.storage.userId)
    wx.removeStorageSync(config.storage.profile)
    wx.removeStorageSync(config.storage.isBound)
    this.globalData.profile = null
    this.globalData.isBound = false
  }
})
