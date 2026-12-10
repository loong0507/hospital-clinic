// P14 报告详情（A17）
const api = require('../../utils/request')
const util = require('../../utils/util')

Page({
  data: {
    report: null,
    typeText: '',
    statusText: ''
  },

  onLoad(options) {
    const id = Number(options.id)
    if (!id) {
      wx.showToast({ title: '缺少报告编号', icon: 'none' })
      return
    }
    api.get('/reports/' + id, {}, { showLoading: true }).then(report => {
      this.setData({
        report,
        typeText: util.reportTypeText(report.reportType),
        statusText: report.status === 'READY' ? '已出报告' : '报告出具中'
      })
    }).catch(() => {})
  },

  onOpenFile() {
    const report = this.data.report
    if (!report || report.status !== 'READY') return
    if (!report.fileUrl) {
      wx.showModal({
        title: '报告正文（演示）',
        content: report.summary || '暂无结论摘要',
        showCancel: false
      })
      return
    }
    wx.showLoading({ title: '打开报告', mask: true })
    wx.downloadFile({
      url: report.fileUrl,
      success(res) {
        wx.hideLoading()
        if (res.statusCode !== 200) {
          wx.showToast({ title: '报告下载失败', icon: 'none' })
          return
        }
        const options = {
          filePath: res.tempFilePath,
          showMenu: true,
          fail() { wx.showToast({ title: '暂不支持打开该文件', icon: 'none' }) }
        }
        if (/\.pdf($|\?)/i.test(report.fileUrl)) options.fileType = 'pdf'
        wx.openDocument(options)
      },
      fail() {
        wx.hideLoading()
        wx.showToast({ title: '报告下载失败', icon: 'none' })
      }
    })
  },

  goList() {
    wx.navigateBack()
  }
})
