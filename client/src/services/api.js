import axios from 'axios';

const normalizedApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

export const apiClient = axios.create({
  baseURL: normalizedApiUrl || '/api',
  withCredentials: true,
  timeout: 25000,
  headers: {
    'Content-Type': 'application/json',
  },
});

if (typeof apiClient.interceptors?.response?.use === 'function') {
  apiClient.interceptors.response.use(
    (response) => response,
    async (error) => {
      const config = error?.config;
      const status = error?.response?.status;
      const method = String(config?.method || 'get').toLowerCase();
      const url = String(config?.url || '');

      const isTransientFailure =
        !error?.response ||
        error?.code === 'ECONNABORTED' ||
        (status >= 502 && status <= 504);

      // Retry safe GET requests (except initial /auth/me probe) up to 2 times for Render wakeups/transient drops
      if (
        import.meta.env.MODE !== 'test' &&
        config &&
        method === 'get' &&
        !url.includes('/auth/me') &&
        isTransientFailure &&
        (config.__retryCount || 0) < 2
      ) {
        config.__retryCount = (config.__retryCount || 0) + 1;
        await new Promise((resolve) => setTimeout(resolve, config.__retryCount * 850));
        return apiClient(config);
      }

      if (
        status === 401 &&
        typeof window !== 'undefined' &&
        !/\/auth\/(login|register|me|forgot-password|reset-password)/.test(url)
      ) {
        window.dispatchEvent(new CustomEvent('tripsplit:session-expired'));
      }

      return Promise.reject(error);
    }
  );
}

export function extractApiErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  const apiError = err?.response?.data?.error;
  if (apiError?.details?.length) {
    return apiError.details[0].message || apiError.message || fallback;
  }
  if (err?.code === 'ECONNABORTED') {
    return 'The server is waking up or took too long to respond. Please try again.';
  }
  if (!err?.response && err?.message === 'Network Error') {
    return 'Unable to reach the server right now. Please check your connection or retry in a few seconds.';
  }
  return apiError?.message || err?.message || fallback;
}

export const authApi = {
  register: (payload) => apiClient.post('/auth/register', payload).then((r) => r.data.data),
  login: (payload) => apiClient.post('/auth/login', payload).then((r) => r.data.data),
  forgotPassword: (payload) =>
    apiClient.post('/auth/forgot-password', payload).then((r) => r.data.data),
  resetPassword: (payload) =>
    apiClient.post('/auth/reset-password', payload).then((r) => r.data.data),
  logout: () => apiClient.post('/auth/logout').then((r) => r.data.data),
  me: () => apiClient.get('/auth/me').then((r) => r.data.data),
};

export const userApi = {
  updateMe: (payload) => apiClient.patch('/users/me', payload).then((r) => r.data.data),
  verifyUpi: (upiId) =>
    apiClient.post('/users/me/upi/verify', { upiId }).then((r) => r.data.data),
  changePassword: (payload) =>
    apiClient.post('/users/me/password', payload).then((r) => r.data.data),
  exportData: () => apiClient.get('/users/me/export').then((r) => r.data.data),
  deleteAccount: (payload) =>
    apiClient.delete('/users/me', { data: payload }).then((r) => r.data.data),
};

export const tripApi = {
  list: () => apiClient.get('/trips').then((r) => r.data.data),
  getById: (tripId) => apiClient.get(`/trips/${tripId}`).then((r) => r.data.data),
  create: (payload) => apiClient.post('/trips', payload).then((r) => r.data.data),
  update: (tripId, payload) => apiClient.patch(`/trips/${tripId}`, payload).then((r) => r.data.data),
  remove: (tripId) => apiClient.delete(`/trips/${tripId}`).then((r) => r.data.data),
  addMember: (tripId, payload) =>
    apiClient.post(`/trips/${tripId}/members`, payload).then((r) => r.data.data),
  removeMember: (tripId, memberUserId) =>
    apiClient.delete(`/trips/${tripId}/members/${memberUserId}`).then((r) => r.data.data),
  manageInvite: (tripId, payload) =>
    apiClient.post(`/trips/${tripId}/invite`, payload).then((r) => r.data.data),
  getSummary: (tripId) => apiClient.get(`/trips/${tripId}/summary`).then((r) => r.data.data),
  downloadPdfReport: (tripId) =>
    apiClient.get(`/trips/${tripId}/report.pdf`, { responseType: 'blob' }).then((r) => r.data),
  downloadCsvReport: (tripId) =>
    apiClient.get(`/trips/${tripId}/report.csv`, { responseType: 'blob' }).then((r) => r.data),
};

export const expenseApi = {
  list: (params = {}) => apiClient.get('/expenses', { params }).then((r) => r.data.data),
  listByTrip: (tripId, params = {}) =>
    apiClient.get(`/trips/${tripId}/expenses`, { params }).then((r) => r.data.data),
  create: (payload) => apiClient.post('/expenses', payload).then((r) => r.data.data),
  update: (expenseId, payload) =>
    apiClient.patch(`/expenses/${expenseId}`, payload).then((r) => r.data.data),
  remove: (expenseId) =>
    apiClient.delete(`/expenses/${expenseId}`).then((r) => r.data.data),
  parseReceipt: (file) => {
    const formData = new FormData();
    formData.append('receipt', file);
    return apiClient
      .post('/expenses/parse-receipt', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data.data);
  },
};

export const analyticsApi = {
  get: (tripId) =>
    apiClient
      .get('/analytics', { params: tripId && tripId !== 'all' ? { tripId } : {} })
      .then((r) => r.data.data),
};

export const settlementApi = {
  list: (params = {}) => apiClient.get('/settlements', { params }).then((r) => r.data.data),
  initiate: (payload) =>
    apiClient.post('/settlements/initiate', payload).then((r) => r.data.data),
  submitProof: (settlementId, payload) =>
    apiClient.patch(`/settlements/${settlementId}/submit`, payload).then((r) => r.data.data),
  verify: (settlementId, payload) =>
    apiClient.patch(`/settlements/${settlementId}/verify`, payload).then((r) => r.data.data),
  cancel: (settlementId, payload = {}) =>
    apiClient.patch(`/settlements/${settlementId}/cancel`, payload).then((r) => r.data.data),
  confirm: (payload) => apiClient.post('/settlements/confirm', payload).then((r) => r.data.data),
  remind: (payload) => apiClient.post('/settlements/remind', payload).then((r) => r.data.data),
};

export const notificationApi = {
  list: (params = {}) => apiClient.get('/notifications', { params }).then((r) => r.data.data),
  markRead: (notificationId) =>
    apiClient.patch(`/notifications/${notificationId}/read`).then((r) => r.data.data),
  markAllRead: () => apiClient.patch('/notifications/read-all').then((r) => r.data.data),
};

export const inviteApi = {
  preview: (token) => apiClient.get(`/invites/${token}`).then((r) => r.data.data),
  join: (token) => apiClient.post(`/invites/${token}/join`).then((r) => r.data.data),
};

export const aiApi = {
  status: () => apiClient.get('/ai/status').then((r) => r.data.data),
  getConversation: (tripId) =>
    apiClient.get(`/ai/trips/${tripId}/conversation`).then((r) => r.data.data),
  clearConversation: (tripId) =>
    apiClient.delete(`/ai/trips/${tripId}/conversation`).then((r) => r.data.data),
  chat: (tripId, message, options = {}) =>
    apiClient.post(`/ai/trips/${tripId}/chat`, { message, ...options }).then((r) => r.data.data),
  getInsights: (tripId) =>
    apiClient.get(`/ai/trips/${tripId}/insights`).then((r) => r.data.data),
  generateSummary: (tripId) =>
    apiClient.post(`/ai/trips/${tripId}/summary`).then((r) => r.data.data),
  suggestExpense: (payload) =>
    apiClient.post('/ai/suggest-expense', payload).then((r) => r.data.data),
  checkDuplicate: (tripId, payload) =>
    apiClient.post(`/ai/trips/${tripId}/check-duplicate`, payload).then((r) => r.data.data),
  searchExpenses: (tripId, query) =>
    apiClient.post(`/ai/trips/${tripId}/search-expenses`, { query }).then((r) => r.data.data),
};
