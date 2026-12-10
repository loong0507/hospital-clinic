// P3 科室列表 + 医生列表（A7、A8）
const api = require('../../utils/request')

Page({
  data: {
    keyword: '',
    departments: [],
    doctorResults: [],
    expandedId: null,
    deptDoctors: [],
    loading: true
  },

  onLoad(options) {
    this.loadDepartments()
    if (options && options.departmentId) {
      this.loadDoctors(Number(options.departmentId))
      this.setData({ expandedId: Number(options.departmentId) })
    }
  },

  onPullDownRefresh() {
    const self = this
    Promise.all([this.loadDepartments(), this.doSearch(true)]).then(() => wx.stopPullDownRefresh())
  },

  loadDepartments() {
    const self = this
    return api.get('/departments', {}, { silent: true }).then(list => {
      self.setData({ departments: list || [], loading: false })
      return list
    }).catch(() => {
      self.setData({ loading: false })
      return []
    })
  },

  onInput(e) {
    this.setData({ keyword: e.detail.value })
  },

  doSearch(silent) {
    const keyword = this.data.keyword.trim()
    const self = this
    return Promise.all([
      api.get('/departments', { keyword }, { silent: true }),
      keyword ? api.get('/doctors', { keyword }, { silent: true }) : Promise.resolve([])
    ]).then(([departments, doctors]) => {
      self.setData({ departments: departments || [], doctorResults: doctors || [] })
    }).catch(() => {})
  },

  onToggleDoctors(e) {
    const id = Number(e.currentTarget.dataset.id)
    if (this.data.expandedId === id) {
      this.setData({ expandedId: null, deptDoctors: [] })
      return
    }
    this.loadDoctors(id)
    this.setData({ expandedId: id })
  },

  loadDoctors(id) {
    const self = this
    return api.get('/doctors', { departmentId: id }, { silent: true }).then(list => {
      self.setData({ deptDoctors: (list || []).map(d => Object.assign({}, d, { initial: (d.name || '医').slice(0, 1) })) })
    }).catch(() => self.setData({ deptDoctors: [] }))
  },

  goDoctor(e) {
    wx.navigateTo({ url: '/pages/doctor/detail?id=' + e.currentTarget.dataset.id })
  }
})
