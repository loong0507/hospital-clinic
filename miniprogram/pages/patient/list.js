// P12 就诊人管理（A4、A5、A6）
const api = require('../../utils/request')
const util = require('../../utils/util')

Page({
  data: {
    list: [],
    loading: true,
    showForm: false,
    relations: ['本人', '同学', '家属'],
    relationValues: ['self', 'classmate', 'family'],
    relationIndex: 0,
    form: { name: '', identityNo: '', relation: 'self', phone: '' }
  },

  onLoad(options) {
    // 由确认挂号页跳转而来时，添加成功后自动返回（options.from=confirm）
    this.fromConfirm = !!(options && options.from === 'confirm')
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
    return api.get('/patients', {}, { silent: true }).then(res => {
      const list = (res.list || []).map(p => Object.assign({}, p, {
        relationText: util.relationText(p.relation),
        initial: (p.name || '人').slice(0, 1)
      }))
      self.setData({ list, loading: false })
    }).catch(() => self.setData({ loading: false }))
  },

  toggleForm() {
    this.setData({ showForm: !this.data.showForm })
  },

  onRelationChange(e) {
    const index = Number(e.detail.value)
    this.setData({ relationIndex: index, 'form.relation': this.data.relationValues[index] })
  },

  onInput(e) {
    this.setData({ ['form.' + e.currentTarget.dataset.field]: e.detail.value })
  },

  onAdd() {
    const form = this.data.form
    if (!form.name || !form.identityNo) {
      wx.showToast({ title: '请填写姓名和证件号', icon: 'none' })
      return
    }
    const self = this
    api.post('/patients', form, { showLoading: true }).then(created => {
      self.setData({ showForm: false, form: { name: '', identityNo: '', relation: 'self', phone: '' }, relationIndex: 0 })
      self.load()
      // 从确认挂号页进入：记下新 id 并返回，确认页会在 onShow 里自动选中
      if (self.fromConfirm && created && created.id) {
        getApp().globalData.pendingPatientId = created.id
        wx.showToast({ title: '已添加', icon: 'success' })
        setTimeout(() => wx.navigateBack(), 600)
      }
    }).catch(() => {})
  },

  onDelete(e) {
    const id = Number(e.currentTarget.dataset.id)
    const self = this
    wx.showModal({
      title: '删除就诊人',
      content: '确认删除该就诊人？其历史挂号记录会一并清除；存在未完成的挂号单时无法删除。',
      success(res) {
        if (!res.confirm) return
        api.del('/patients/' + id, {}, { showLoading: true, silent: true }).then(() => {
          wx.showToast({ title: '已删除', icon: 'success' })
          self.load()
        }).catch(err => {
          // 显示后端给出的具体原因（如"存在未完成的挂号单，不能删除"）
          const msg = (err && err.message && err.message !== '网络异常，请重试')
            ? err.message : '删除失败，请重试'
          wx.showToast({ title: msg, icon: 'none' })
        })
      }
    })
  }
})
