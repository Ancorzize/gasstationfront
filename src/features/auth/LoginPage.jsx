import React, { useState, useEffect } from 'react';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { authService } from './services/authService';
import { companyService } from '../settings/services/companyService';
import fondoImage from '../../images/fondo1.webp';
import logoDefault from '../../images/logoGranjas.webp';
import { useNavigate } from 'react-router-dom';
import { Loader2, KeyRound, QrCode } from 'lucide-react';
import { AndroidDownloadButton } from '../../components/AndroidDownloadButton';
import { QrLoginScanner } from './components/QrLoginScanner';

export const LoginPage = () => {
  const [loginMode, setLoginMode] = useState('credentials');
  const [credentials, setCredentials] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  

  const [companyConfig, setCompanyConfig] = useState({
    logo_url: null,
    nombre_empresa: 'Sistema de Gestión' 
  });

  const navigate = useNavigate();

  useEffect(() => {
    const fetchCompanyData = async () => {
      try {
        const response = await companyService.getConfig();
        if (response.status && response.data) {
          setCompanyConfig({
            logo_url: response.data.logo?.src || null, 
            nombre_empresa: response.data.nombre_empresa
          });
        }
      } catch (err) {
        console.error("Error cargando configuración inicial:", err);
      }
    };
    fetchCompanyData();
  }, []);

  const handleChange = (e) => {
    setCredentials({
      ...credentials,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await authService.login(credentials.email, credentials.password);
      if (response.status) {
        const rol = response.data?.rol;

        if (['islero', 'vendedor'].includes(rol)) {
          navigate('/operacion/turnos');
        } else {
          navigate('/dashboard');
        }
      }
    } catch (err) {
      setError(err.message || "Error de autenticación");
    } finally {
      setLoading(false);
    }
  };

  const handleQrLogin = async (qrToken) => {
    setLoading(true);
    setError(null);

    try {
      const response = await authService.loginWithQr(qrToken);
      if (response.status) {
        const rol = response.data?.rol;

        if (['islero', 'vendedor'].includes(rol)) {
          navigate('/operacion/turnos');
        } else {
          navigate('/dashboard');
        }
      }
    } catch (err) {
      setError(err.message || "Código QR no válido");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div 
     className="min-h-screen flex items-center justify-center p-4 bg-cover bg-center bg-no-repeat"
      style={{ 
        backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.4), rgba(0, 0, 0, 0.4)), url(${fondoImage})`,
        filter: 'brightness(1.1)' 
      }}
    >
      <div className="max-w-md w-full bg-zinc-900/40 backdrop-blur-xl p-10 rounded-[3rem] border border-white/5 shadow-2xl">
        
        <div className="flex flex-col items-center mb-8">
          <div className="w-64 h-32 flex items-center justify-center overflow-hidden">
            <img 
              src={companyConfig.logo_url || logoDefault} 
              alt={companyConfig.nombre_empresa} 
              className="max-w-full max-h-full object-contain drop-shadow-[0_0_15px_rgba(255,255,255,0.1)] transition-all duration-700"
            />
          </div>
          
          <div className="h-1 w-12 bg-yellow-500 rounded-full mt-6 opacity-40"></div>
          
          <p className="text-zinc-400 text-[9px] uppercase tracking-[0.3em] mt-4 font-black">
            Portal Administrativo
          </p>
        </div>

        {/* Selector de método de acceso */}
        <div className="grid grid-cols-2 gap-1.5 p-1 mb-6 rounded-2xl bg-white/5 border border-white/10">
          <button
            type="button"
            onClick={() => {
              setLoginMode('credentials');
              setError(null);
            }}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${
              loginMode === 'credentials'
                ? 'bg-yellow-500 text-black shadow-md'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            <KeyRound size={14} /> Correo
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginMode('qr');
              setError(null);
            }}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${
              loginMode === 'qr'
                ? 'bg-yellow-500 text-black shadow-md'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            <QrCode size={14} /> Código QR
          </button>
        </div>

        {error && (
          <div className="mb-5 bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-2xl text-xs text-center font-bold uppercase tracking-wider">
            {error}
          </div>
        )}

        {loginMode === 'credentials' ? (
          <form onSubmit={handleSubmit} className="space-y-5">
            <Input 
              label="Usuario / Email"
              name="email"
              type="email"
              value={credentials.email}
              onChange={handleChange}
              required
              className="bg-white/5 border-white/10 text-white rounded-2xl"
            />

            <Input 
              label="Contraseña"
              name="password"
              type="password"
              value={credentials.password}
              onChange={handleChange}
              required
              className="bg-white/5 border-white/10 text-white rounded-2xl"
            />

            <div className="pt-4">
              <Button 
                type="submit" 
                disabled={loading}
                className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-black py-4 rounded-2xl shadow-xl transition-all"
              >
                {loading ? <Loader2 className="animate-spin mx-auto" size={20} /> : "INICIAR SESIÓN"}
              </Button>
            </div>
          </form>
        ) : (
          <QrLoginScanner onScan={handleQrLogin} loading={loading} />
        )}

        {/* Botón de descarga de APK para dispositivos móviles */}
        <div className="mt-4">
          <AndroidDownloadButton variant="inline" />
        </div>

        {/* Footer Dinámico */}
        <p className="text-center mt-10 text-zinc-500 text-[10px] font-medium uppercase tracking-widest">
          © {new Date().getFullYear()} {companyConfig.nombre_empresa}
        </p>
      </div>
    </div>
  );
};