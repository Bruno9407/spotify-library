import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { createAppRouter } from './router'
import { createHttpClient, setHttpClient } from './api/http'
import { getAccessToken, getSessionEpoch, refreshAccessToken } from './auth/spotifyAuth'
import { useAuthStore } from './stores/auth'
import './styles/main.css'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)

const auth = useAuthStore(pinia)
setHttpClient(
  createHttpClient({
    getAccessToken,
    refreshAccessToken,
    getSessionEpoch,
    onSessionExpired: () => auth.expireSession(),
  }),
)

app.use(createAppRouter())
app.mount('#app')
