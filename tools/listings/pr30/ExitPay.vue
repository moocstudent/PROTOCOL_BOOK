<template>
  <main class="exit">
    <section v-if="state === 'loading'">正在查询这条车道上的车辆…</section>

    <section v-else-if="state === 'pay'">
      <h1>{{ order.plate }}</h1>
      <p>停车 {{ order.minutes }} 分钟,应付 <b>{{ (order.feeCents / 100).toFixed(2) }}</b> 元</p>
      <button :disabled="paying" @click="pay">{{ paying ? '支付中…' : '确认支付' }}</button>
    </section>

    <section v-else-if="state === 'waiting'">
      <p>支付成功,正在抬杆…</p>
      <progress :value="elapsed" max="5" />
    </section>

    <section v-else-if="state === 'opened'">
      <h1>已抬杆,一路顺风</h1>
    </section>

    <section v-else-if="state === 'help'">
      <h1>道闸没有响应</h1>
      <p>请把放行码对准出口扫码器;值班员也已收到通知。</p>
      <img v-if="releaseQr" :src="releaseQr" alt="release code" />
    </section>

    <section v-else>{{ error }}</section>
  </main>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import QRCode from 'qrcode'

// the QR code printed on the lane: https://pay.example.com/exit?lot=GZ0001&lane=L03
const query = new URLSearchParams(location.search)
const lot = query.get('lot')
const lane = query.get('lane')

const state = ref('loading')          // loading → pay → waiting → opened | help
const order = ref(null)
const paying = ref(false)
const elapsed = ref(0)
const releaseQr = ref('')
const error = ref('')
let source = null
let ticker = null
let releaseCode = ''                  // fetched right after payment, shown only if help is needed

async function api(path, init = {}) {
  const res = await fetch('/api/v1' + path, { headers: { 'Content-Type': 'application/json' }, ...init })
  if (!res.ok) throw new Error('HTTP ' + res.status)
  return res.json()
}

onMounted(async () => {
  try {
    order.value = await api(`/exits/pending?lot=${lot}&lane=${lane}`)
    state.value = 'pay'
  } catch (e) {
    error.value = '没有找到这条车道上的车辆,请稍后再扫一次'
    state.value = 'error'
  }
})

function invokeWechatPay(args) {
  return new Promise((resolve, reject) => {
    const call = () => WeixinJSBridge.invoke('getBrandWCPayRequest', args, (r) =>
      r.err_msg === 'get_brand_wcpay_request:ok' ? resolve() : reject(new Error(r.err_msg)))
    if (typeof WeixinJSBridge === 'undefined') {
      document.addEventListener('WeixinJSBridgeReady', call, { once: true })
    } else {
      call()
    }
  })
}

async function pay() {
  paying.value = true
  try {
    const args = await api(`/pay/wechat/${order.value.id}`, { method: 'POST' })  // appId, timeStamp, package, paySign…
    await invokeWechatPay(args)
    // don't wait for the channel's notification: ask the backend to query the order now.
    // The reply already carries the offline release code, while the phone still has signal.
    const confirmed = await api(`/exits/${order.value.id}/confirm`, { method: 'POST' })
    releaseCode = confirmed.releaseCode
    waitForBarrier(order.value.id)
  } catch (e) {
    paying.value = false              // cancelled or failed: stay on the pay screen
  }
}

function waitForBarrier(id) {
  state.value = 'waiting'
  const started = Date.now()
  ticker = setInterval(() => {
    elapsed.value = (Date.now() - started) / 1000
    if (elapsed.value >= 5 && state.value === 'waiting') showHelp(id)   // the server says HELP at ~4 s too
  }, 200)

  if ('EventSource' in window) {
    source = new EventSource(`/api/v1/exits/${id}/events`)
    source.addEventListener('released', done)
    source.addEventListener('help', () => showHelp(id))
    source.onerror = () => { source.close(); source = null; poll(id, 500) }   // proxy cut the stream
  } else {
    poll(id, 500)
  }
}

async function poll(id, delay) {
  if (state.value !== 'waiting') return
  try {
    const { status } = await api(`/exits/${id}`)
    if (status === 'RELEASED') return done()
    if (status === 'HELP') return showHelp(id)
  } catch (e) {
    // the phone's own network blinked: keep trying
  }
  setTimeout(() => poll(id, Math.min(delay * 1.5, 3000)), delay)
}

async function showHelp(id) {
  if (state.value === 'help' || state.value === 'opened') return
  state.value = 'help'
  // "lane|order|expiry|hmac", verified offline by the lane scanner — a basement may have no signal now
  const code = releaseCode || (await api(`/exits/${id}/release-code`)).code
  releaseQr.value = await QRCode.toDataURL(code)            // rendered locally, no network needed
}

function done() {
  state.value = 'opened'
  cleanup()
}

function cleanup() {
  clearInterval(ticker)
  if (source) source.close()
}

// the WeChat in-app browser pauses pages in the background: re-check on return
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && state.value === 'waiting') poll(order.value.id, 0)
})

onBeforeUnmount(cleanup)
</script>
