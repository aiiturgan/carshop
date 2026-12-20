// One Axios instance for the whole app. It adds the JWT to every request.
import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Turns any Axios error into a readable message
export const errMsg = (e) => e?.response?.data?.message || e?.message || 'Something went wrong';

export default api;
