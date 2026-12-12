const API_URL = import.meta.env.VITE_API_URL;

const getHeaders = () => ({
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${localStorage.getItem('token')}`,
});

export const employeePortfolioService = {
  getResumen: async (params = {}) => {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    );
    const query = new URLSearchParams(clean).toString();
    const res = await fetch(`${API_URL}/cartera/empleados/resumen${query ? `?${query}` : ''}`, {
      headers: getHeaders(),
    });
    return res.json();
  },

  getHistorico: async (userId, params = {}) => {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    );
    const query = new URLSearchParams(clean).toString();
    const res = await fetch(`${API_URL}/cartera/empleados/${userId}/historico${query ? `?${query}` : ''}`, {
      headers: getHeaders(),
    });
    return res.json();
  },

  registrarMovimiento: async (data) => {
    const res = await fetch(`${API_URL}/cartera/empleados/movimientos`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return res.json();
  },
};
