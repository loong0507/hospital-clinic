// P4 医生详情（A9）
const api = require('../../utils/request')
const util = require('../../utils/util')

Page({
  data: {
    doctor: null,
    initial: '',
    statusText: ''
  },

  onLoad(options) {
    const id = Number(options.id || options.doctorId)
    if (!id) {
      wx.showToast({ title: '缺少医生编号', icon: 'none' })
      return
    }
    this.load(id)
  },

  load(id) {
    const self = this
    api.get('/doctors/' + id, {}, { showLoading: true }).then(doctor => {
      self.setData({
        doctor,
        initial: (doctor.name || '医').slice(0, 1),
        statusText: doctor.status === 'ON_DUTY' ? '在岗' : '停诊'
      })
    }).catch(() => {})
  },

  goSchedule() {
    const d = this.data.doctor
    wx.navigateTo({
      url: '/pages/schedule/select?doctorId=' + d.id + '&departmentId=' + d.departmentId +
        '&doctorName=' + encodeURIComponent(d.name) + '&title=' + encodeURIComponent(d.title)
    })
  },

  goDepartments() {
    wx.navigateTo({ url: '/pages/departments/departments?departmentId=' + this.data.doctor.departmentId })
  }
})
