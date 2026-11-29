import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

api.interceptors.request.use(cfg => {
  const token = localStorage.getItem('ll_token')
  if (token) cfg.headers.Authorization = `Bearer ${token}`
  return cfg
})

api.interceptors.response.use(
  r => r,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('ll_token')
      localStorage.removeItem('ll_user')
      window.location.href = '/'
    }
    return Promise.reject(err)
  }
)

export const authAPI = {
  register: (username, password) => api.post('/auth/register', { username, password }),
  login:    (username, password) => api.post('/auth/login',    { username, password }),
  me:       ()                   => api.get('/auth/me'),
}

export const txAPI = {
  list:   (params = {}) => api.get('/transactions/', { params }),
  create: (data)        => api.post('/transactions/', data),
  delete: (id)          => api.delete(`/transactions/${id}`),
  stats:  ()            => api.get('/transactions/stats/summary'),
}

export const nlpAPI = {
  send: (message) => api.post('/nlp/voice-to-budget', { message }),
}

export default api
