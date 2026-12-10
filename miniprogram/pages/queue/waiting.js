// P9 候诊叫号（A13 + B4/B5 演示 + WebSocket / 轮询降级）
const api = require('../../utils/request')
const queue = require('../../utils/queue')
const config = require('../../utils/config')
const util = require('../../utils/util')

Page({
  data: {
    regId: null,
    reg: null,
    statusText: '',
    queueList: [],
    myQueueNo: 0,
    currentNo: 0,
    connText: '连接中…',
    degraded: false,
    notices: [],
    timeline: [],
    isMock: config.useMock,
    loading: true
  },

  onLoad(options) {
    const regId = Number(options.regId)
    if (!regId) {
      wx.showToast({ title: '缺少挂号单编号', icon: 'none' })
      return
    }
    this.setData({ regId })
    const self = this
    this.load().then(() => self.connect())
  },

  onShow() {
    if (this.data.reg && !this.channel) this.connect()
  },

  onHide() {
    this.closeChannel()
  },

  onUnload() {
    this.closeChannel()
  },

  onPullDownRefresh() {
    const self = this
    this.load().then(() => wx.stopPullDownRefresh())
  },

  connect() {
    const self = this
    this.channel = queue.connect({
      regId: this.data.regId,
      departmentId: this.data.reg && this.data.reg.departmentId,
      onStatus: text => self.setData({ connText: text, degraded: text.indexOf('中断') >= 0 }),
      onMessage: msg => self.onMessage(msg)
    })
  },

  closeChannel() {
    if (this.channel) {
      this.channel.close()
      this.channel = null
    }
  },

  load() {
    const self = this
    return api.get('/registrations/' + this.data.regId, {}, { silent: true }).then(reg => {
      const active = ['CALLING', 'IN_CONSULT', 'COMPLETED'].indexOf(reg.status) >= 0
      self.setData({
        reg,
        statusText: util.regStatusText(reg.status),
        myQueueNo: reg.queueNo || 0,
        currentNo: reg.queueNo || 0,
        timeline: self.buildTimeline(reg.status),
        loading: false
      })
      // B4 是医生端接口，真实后端（患者端）并未实现：返回的是 404 HTML 而非 JSON，
      // 会触发「服务返回格式异常」。因此真实模式只展示自己的序号，不请求该接口；
      // 演示模式下 mock 有 B4 数据，才拉取排队列表。
      if (!config.useMock) return
      return api.get('/admin/queue', { doctorId: reg.doctorId, workDate: util.dateOnly(reg.slotTime) }, { silent: true })
        .then(list => {
          if (!active && list && list.length) {
            self.setData({
              currentNo: list[0].queueNo || 0,
              queueList: list.slice(0, 8).map(x => Object.assign({}, x, { statusText: util.regStatusText(x.status) }))
            })
          }
        }).catch(() => {})
    }).catch(() => self.setData({ loading: false }))
  },

  buildTimeline(status) {
    const steps = [
      { key: 'BOOKED', label: '预约成功' },
      { key: 'WAITING', label: '候诊排队' },
      { key: 'CALLING', label: '叫号中' },
      { key: 'IN_CONSULT', label: '就诊中' },
      { key: 'COMPLETED', label: '就诊完成' }
    ]
    const order = ['PENDING_PAY', 'BOOKED', 'WAITING', 'CALLING', 'IN_CONSULT', 'COMPLETED']
    const current = order.indexOf(status)
    return steps.map((step, i) => {
      const index = order.indexOf(step.key)
      return Object.assign({}, step, {
        state: index < current ? 'done' : index === current ? 'current' : ''
      })
    })
  },

  onMessage(msg) {
    if (!msg || !msg.type) return
    const set = { notices: [{ text: msg.message || '候诊状态已更新', time: msg.timestamp || util.formatTime(new Date()) }].concat(this.data.notices).slice(0, 5) }
    if (msg.myQueueNo) set.myQueueNo = msg.myQueueNo
    if (msg.currentNo) set.currentNo = msg.currentNo
    this.setData(set)
    if (msg.type === 'CALL') {
      // 弹窗统一由 app.js 的全局叫号监听负责（人停在任意页面都能收到），
      // 这里只刷新本页时间轴和队号，避免同一号弹两次。
      this.load()
    }
    if (msg.type === 'SKIP') wx.showToast({ title: '已过号，请等待重新叫号', icon: 'none' })
  },

  onMockAction(e) {
    const action = e.currentTarget.dataset.action
    if (!action) return
    const self = this
    const call = (act, quiet) => api.post(
      '/admin/queue/call',
      { regId: self.data.regId, action: act },
      { showLoading: !quiet }
    )
    const afterCall = () => {
      // 用当前页面已加载的挂号单数据直接弹窗，不等轮询、不等网络往返
      const app = getApp()
      if (app && typeof app.notifyNow === 'function') {
        app.notifyNow(self.data.reg || { regId: self.data.regId })
      }
      self.load()
    }

    if (action === 'ALL') {
      // 一键走完：入队 → 叫号 → 接诊 → 完成（完成时 mock 自动生成病历和报告）
      const steps = ['WAITING', 'CALL', 'START', 'FINISH']
      let chain = Promise.resolve()
      steps.forEach(step => {
        chain = chain.then(() => call(step, true).then(() => {
          if (step === 'CALL') afterCall()
          // 留时间给全局轮询读到 CALLING，否则弹窗还没查到状态就被下一步改掉
          return new Promise(resolve => setTimeout(resolve, 500))
        }))
      })
      chain.then(() => self.load()).catch(() => {})
      return
    }

    call(action).then(() => {
      self.load()
      if (action === 'CALL') afterCall()
      if (action === 'SKIP') {
        const app = getApp()
        if (app && typeof app.clearCallSeen === 'function') app.clearCallSeen(self.data.regId)
      }
    }).catch(() => {})
  },

  onMockReset() {
    const app = getApp()
    if (app && typeof app.resetCallState === 'function') app.resetCallState()
    api.post('/admin/reset', {}, { showLoading: true }).then(() => {
      wx.showToast({ title: '演示数据已重置', icon: 'success' })
      wx.reLaunch({ url: '/pages/index/index' })
    }).catch(() => {})
  },

  goList() {
    wx.switchTab({ url: '/pages/registration/list' })
  }
})
