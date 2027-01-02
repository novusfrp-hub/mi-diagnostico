// components/PuertaAcceso.jsx
// Nada del programa se monta ni se descarga hasta que entra una cuenta activa.
// Al cerrar sesión se desmonta todo, así que no quedan datos a la vista ni en memoria.
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { signOut } from 'firebase/auth';
import { LogOut, RefreshCw } from 'lucide-react';
import { auth } from '../firebase';
import useSesion from '../hooks/useSesion';
import ModalAutenticacion from './ModalAutenticacion';
import ModalEstadoUsuario from './ModalEstadoUsuario';
import { Boton, EstilosBase, T } from './ui/piezas';

const ESPERA_MS = 8000;
const sinAvisos = () => () => {};
const direccionObs = () => Boolean(new URLSearchParams(window.location.search).get('obs'));

function Comprobando({ conCuenta }) {
  const [tarda, setTarda] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setTarda(true), ESPERA_MS);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="bv-raiz" role="status" style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', padding: '16px', textAlign: 'center', backgroundColor: T.fondo, color: T.suave, fontFamily: T.ui, fontSize: '13px' }}>
      <EstilosBase />
      <span>{tarda ? 'No se pudo comprobar tu cuenta. Revisa la conexión a internet.' : 'Comprobando tu cuenta...'}</span>
      {tarda && (
        <div style={{ display: 'flex', gap: '8px' }}>
          <Boton icono={RefreshCw} onClick={() => window.location.reload()}>Reintentar</Boton>
          {conCuenta && <Boton icono={LogOut} onClick={() => signOut(auth)}>Cerrar sesión</Boton>}
        </div>
      )}
    </div>
  );
}

export default function PuertaAcceso({ children }) {
  const { usuario, perfil, recargarPerfil } = useSesion();
  // OBS abre la página en su propio navegador, sin cuenta: ahí solo se pinta la lectura del multímetro
  const esObs = useSyncExternalStore(sinAvisos, direccionObs, () => false);

  if (esObs) return children({ usuario: null, perfil: null });
  if (usuario === null) return <div style={{ position: 'fixed', inset: 0, backgroundColor: T.fondo }}><ModalAutenticacion visible /></div>;
  if (!usuario || !perfil) return <Comprobando key={usuario?.uid || 'sesion'} conCuenta={Boolean(usuario)} />;
  if (perfil.estado === 'pendiente' || perfil.estado === 'bloqueado') return <ModalEstadoUsuario perfil={perfil} onRecargarPerfil={recargarPerfil} />;
  return <React.Fragment key={usuario.uid}>{children({ usuario, perfil })}</React.Fragment>;
}
