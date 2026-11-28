const API_URL = import.meta.env.VITE_API_URL;

export const authService = {
  login: async (email, password) => {
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ email, password }),
      });

      const result = await response.json();

      if (result.status === true) {
        localStorage.setItem('token', result.data.token);
        localStorage.setItem('user', JSON.stringify(result.data.user));
        localStorage.removeItem('permissions');
        
        return result; 
      } else {
        throw new Error(result.message || 'Error en la autenticación');
      }
    } catch (error) {
      throw error;
    }
  },

  loginWithQr: async (qrToken) => {
    const response = await fetch(`${API_URL}/auth/login-qr`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({ qr_token: qrToken }),
    });

    const result = await response.json();

    if (result.status === true) {
      localStorage.setItem('token', result.data.token);
      localStorage.setItem('user', JSON.stringify(result.data.user));
      localStorage.removeItem('permissions');
      return result;
    }

    throw new Error(result.message || 'Código QR no válido');
  },

  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('permissions');
    window.dispatchEvent(new CustomEvent('gasstation:logout'));
  },

  getToken: () => {
    return localStorage.getItem('token');
  }
};