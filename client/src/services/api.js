import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api',
});

export const fetchRecommendations = async (payload) => {
  const { data } = await api.post('/recommendations', payload);
  return data;
};

export const saveProfile = async (payload) => {
  const { data } = await api.post('/profiles', payload);
  return data;
};

export default api;
