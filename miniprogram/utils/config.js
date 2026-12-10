/**
 * 集中配置（对应 D:/毕设/接口字段字典_v1.md 第 1 节）
 * 页面里不写死任何域名。
 */

// 电脑的局域网 IP —— 换 WiFi 后只需改这一行。
// 查法：Windows 终端执行 ipconfig，取「无线局域网适配器 WLAN」的 IPv4 地址。
// 前提：手机与电脑连同一个 WiFi，且后端用 runserver 0.0.0.0:8000 启动。
const HOST = '10.83.224.75'

const config = {
  // true = 演示数据模式（无需后端，模拟器直接可跑）；false = 调 Django REST 接口
  useMock: true,

  // 分工清单约定 Django 端口 8000
  baseUrl: 'http://' + HOST + ':8000/api',
  wsHost: 'ws://' + HOST + ':8000',

  storage: {
    token: 'token',
    userId: 'userId',
    profile: 'profile',
    // 绑定状态独立落盘：登录接口一返回就写入，供 tabBar 页守卫同步读取，
    // 避免 loadProfile 异步回来前守卫读到空值而误放行。
    isBound: 'isBound',
    mockDb: 'mockDb',
    // 真机调试用的稳定登录标识：wx.login 的 code 一次性、每次变，
    // 演示模式下直接用它当 openid 会导致每次登录都是新用户。
    // 这里给每台设备存一个固定值，保证同一设备多次登录命中同一用户。
    deviceCode: 'deviceCode'
  },

  requestTimeout: 10000
}

module.exports = config
