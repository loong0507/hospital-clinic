// P2 首页（A7、A8、A3 + 公告）
const api = require('../../utils/request')
const config = require('../../utils/config')
const util = require('../../utils/util')

Page({
  data: {
    profile: { name: '同学', role: null },
    roleText: '未绑定',
    isMock: config.useMock,
    keyword: '',
    notices: [],
    departments: [],
    doctors: [],
    loading: true
  },

  onLoad() {
    this.loadData()
  },

  onShow() {
    if (!getApp().ensureBound()) return
  },

  onPullDownRefresh() {
    const self = this
    this.loadData().then(() => wx.stopPullDownRefresh())
  },

  loadData() {
    const self = this
    this.setData({ loading: true })
    return Promise.all([
      api.get('/user/profile', {}, { silent: true }).catch(() => null),
      api.get('/departments', {}, { silent: true }).catch(() => []),
      api.get('/doctors', {}, { silent: true }).catch(() => []),
      api.get('/messages', { page: 1, pageSize: 20 }, { silent: true }).catch(() => ({ list: [] }))
    ]).then(([profile, departments, doctors, messages]) => {
      const fallback = [
        { id: 0, title: '预约挂号说明', content: '选择科室、医生与号源后提交预约，请在 15 分钟内完成模拟支付。' },
        { id: 1, title: '就诊提醒', content: '已预约患者可在「候诊叫号」页查看排队进度与叫号提醒。' }
      ]
      const notices = (messages.list || []).filter(x => x.type === 'NOTICE').map(x => ({ id: x.id, title: x.title, content: x.content }))
      self.setData({
        profile: profile || { name: '同学', role: null },
        roleText: util.roleText(profile && profile.role),
        departments: (departments || []).slice(0, 5),
        doctors: (doctors || []).slice(0, 4).map(d => Object.assign({}, d, { initial: (d.name || '医').slice(0, 1) })),
        notices: notices.length ? notices.slice(0, 4) : fallback,
        loading: false
      })
    })
  },

  navigate(url) {
    wx.navigateTo({ url })
  },

  // bindtap 收到的是 event，必须从 dataset 里取 url
  go(e) {
    const url = e.currentTarget.dataset.url
    if (url) this.navigate(url)
  },

  goTab(e) {
    const url = e.currentTarget.dataset.url
    if (url) wx.switchTab({ url })
  },

  onSearch() {
    this.navigate('/pages/departments/departments')
  },

  // 公告跳消息页，并让消息页自动选中「公告」标签
  goNotice() {
    const app = getApp()
    app.globalData.messageTab = 'NOTICE'
    wx.switchTab({ url: '/pages/message/list' })
  },

  goDoctor(e) {
    this.navigate('/pages/doctor/detail?id=' + e.currentTarget.dataset.id)
  },

  goDepartment(e) {
    this.navigate('/pages/departments/departments?departmentId=' + e.currentTarget.dataset.id)
  }
})
