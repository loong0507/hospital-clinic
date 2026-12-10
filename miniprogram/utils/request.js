/**
 * 统一请求封装：自动带 Bearer Token，统一拆 {code,message,data} 外壳。
 * 约定见《接口字段字典_v1.md》第 0、1 节。页面只处理 data，不重复解析外壳。
 */
const config = require('./config')
const mock = require('./mock')

function isLoginPage() {
  const pages = getCurrentPages()
  if (!pages.length) return false
  const route = pages[pages.length - 1].route || ''
  return route.indexOf('pages/login/login') >= 0
}

function request(options) {
  const opts = options || {}
  const method = String(opts.method || 'GET').toUpperCase()
  const data = opts.data || {}
  const header = Object.assign({ 'Content-Type': 'application/json' }, opts.header || {})
  const token = wx.getStorageSync(config.storage.token)
  if (token) header.Authorization = 'Bearer ' + token

  if (opts.showLoading) wx.showLoading({ title: '处理中', mask: true })

  let pending
  if (config.useMock) {
    pending = mock.dispatch({ url: opts.url, method, data, header })
  } else {
    pending = new Promise((resolve, reject) => {
      wx.request({
        url: config.baseUrl + opts.url,
        method,
        data,
        header,
        timeout: config.requestTimeout,
        success: res => resolve(res.data),
        fail: err => reject(err)
      })
    })
  }

  return pending.then(res => {
    if (opts.showLoading) wx.hideLoading()
    if (!res || typeof res.code === 'undefined') {
      // 非 JSON 响应（如 404 的 HTML 页面）也要尊重 silent，避免静默调用弹出提示
      const err = new Error('服务返回格式异常')
      if (!opts.silent) wx.showToast({ title: err.message, icon: 'none' })
      throw err
    }
    if (res.code === 200) return res.data

    if (res.code === 401) {
      wx.removeStorageSync(config.storage.token)
      if (!isLoginPage()) wx.reLaunch({ url: '/pages/login/login' })
    }
    if (!opts.silent) wx.showToast({ title: res.message || '请求失败', icon: 'none' })
    const err = new Error(res.message || '请求失败')
    err.code = res.code
    throw err
  }).catch(err => {
    // 上一个 then 里已经 hideLoading 过；这里再调一次会连刚弹出的 toast 一起关掉，
    // 导致「该学号已被绑定」这类后端错误提示一闪而过，看起来像没提示。
    if (!err || !err.code) {
      if (opts.showLoading) wx.hideLoading()
      if (!opts.silent) wx.showToast({ title: '网络异常，请重试', icon: 'none' })
    }
    throw err
  })
}

module.exports = {
  request,
  get: (url, data, options) => request(Object.assign({ url, method: 'GET', data }, options || {})),
  post: (url, data, options) => request(Object.assign({ url, method: 'POST', data }, options || {})),
  put: (url, data, options) => request(Object.assign({ url, method: 'PUT', data }, options || {})),
  del: (url, data, options) => request(Object.assign({ url, method: 'DELETE', data }, options || {}))
}
