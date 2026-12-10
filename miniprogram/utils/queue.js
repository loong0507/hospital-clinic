/**
 * 候诊实时通道：演示模式走本地事件总线；真实模式按字典第 6 节连 WebSocket，
 * 断线后每 5 秒轮询 A13 挂号单详情作为降级方案。
 */
const config = require('./config')
const mock = require('./mock')
const api = require('./request')

function connect(options) {
  const opts = options || {}
  const onMessage = opts.onMessage || function () {}
  const onStatus = opts.onStatus || function () {}

  if (config.useMock) {
    const unsubscribe = mock.subscribe(onMessage)
    onStatus('演示模式 · 实时通道已就绪')
    return {
      close: function () {
        unsubscribe()
        onStatus('通道已断开')
      }
    }
  }

  const token = wx.getStorageSync(config.storage.token) || ''
  const url = config.wsHost + '/ws/queue/' + opts.departmentId + '?token=' + encodeURIComponent(token)
  let closed = false
  let retryTimer = null
  let socket = null

  const pollTimer = setInterval(function () {
    if (closed) return
    api.get('/registrations/' + opts.regId, {}, { silent: true }).then(function (reg) {
      if (closed) return
      onMessage({
        type: 'QUEUE_UPDATE',
        myQueueNo: reg.queueNo || 0,
        currentNo: reg.queueNo || 0,
        regId: reg.regId,
        message: ''
      })
    }).catch(function () {})
  }, 5000)

  function open() {
    if (closed) return
    try {
      socket = wx.connectSocket({ url })
      socket.onOpen(function () {
        if (!closed) onStatus('实时连接正常')
      })
      socket.onMessage(function (res) {
        if (closed) return
        try { onMessage(JSON.parse(res.data)) } catch (e) {}
      })
      socket.onClose(function () {
        if (closed) return
        onStatus('实时连接中断，已切换轮询')
        retryTimer = setTimeout(open, 3000)
      })
      socket.onError(function () {
        if (!closed) onStatus('实时连接中断，已切换轮询')
      })
    } catch (e) {
      onStatus('实时连接中断，已切换轮询')
      retryTimer = setTimeout(open, 3000)
    }
  }
  open()

  return {
    close: function () {
      closed = true
      clearInterval(pollTimer)
      if (retryTimer) clearTimeout(retryTimer)
      if (socket) {
        try { socket.close() } catch (e) {}
      }
    }
  }
}

module.exports = { connect }
