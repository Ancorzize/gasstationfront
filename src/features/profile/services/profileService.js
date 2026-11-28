const API_URL = import.meta.env.VITE_API_URL;

const getHeaders = () => ({
  'Content-Type': 'application/json',
  'Accept': 'application/json',
  'Authorization': `Bearer ${localStorage.getItem('token')}`
});

export const profileService = {
  updateProfile: async (data) => {
    const res = await fetch(`${API_URL}/perfil`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    return res.json();
  },

  getMyQr: async () => {
    const res = await fetch(`${API_URL}/perfil/qr`, {
      method: 'GET',
      headers: getHeaders()
    });
    return res.json();
  },

  regenerateMyQr: async () => {
    const res = await fetch(`${API_URL}/perfil/qr/regenerar`, {
      method: 'POST',
      headers: getHeaders()
    });
    return res.json();
  }
};