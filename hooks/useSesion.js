// hooks/useSesion.js
// Quién entró y qué perfil tiene. Lo usa components/PuertaAcceso.jsx antes de mostrar nada.
import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, onSnapshot, runTransaction, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { esCorreoSuperAdmin } from '../utils/rolesUsuario';

export default function useSesion() {
  const [usuario, setUsuario] = useState(undefined); // undefined: todavía no se sabe
  const [perfil, setPerfil] = useState(null);

  useEffect(() => {
    let dejarDeEscucharPerfil = null;
    const unsub = onAuthStateChanged(auth, (user) => {
      // Cerrar la escucha de la cuenta anterior antes de cambiar de usuario
      if (dejarDeEscucharPerfil) dejarDeEscucharPerfil();
      dejarDeEscucharPerfil = null;
      setPerfil(null);
      setUsuario(user || null);
      if (!user) return;
      const docRef = doc(db, 'usuarios', user.uid);
      dejarDeEscucharPerfil = onSnapshot(docRef, async (snap) => {
        const esAdminMaestro = esCorreoSuperAdmin(user.email);

        if (snap.exists()) {
          const data = snap.data();
          if (esAdminMaestro && (data.rol !== 'super_admin' || data.estado !== 'activo')) {
            try {
              await updateDoc(docRef, { rol: 'super_admin', estado: 'activo' });
              data.rol = 'super_admin';
              data.estado = 'activo';
            } catch (e) {}
          }
          if (auth.currentUser?.uid === user.uid) setPerfil(data);
        } else if (!snap.metadata.fromCache) {
          const nuevoPerfil = {
            uid: user.uid,
            email: user.email || '',
            nombre: user.displayName || (esAdminMaestro ? 'Andrés (Marshall Pro)' : 'Técnico'),
            taller: esAdminMaestro ? 'Laboratorio Marshall Cell' : 'Taller Técnico',
            rol: esAdminMaestro ? 'super_admin' : 'tecnico',
            // Sin aprobación previa (cuenta nueva o perfil eliminado) siempre queda pendiente
            estado: esAdminMaestro ? 'activo' : 'pendiente',
            fechaRegistro: new Date().toISOString()
          };
          try {
            // Transacción: no pisar el perfil completo que el formulario de registro pueda estar creando
            const perfilFinal = await runTransaction(db, async (tx) => {
              const actual = await tx.get(docRef);
              if (actual.exists()) return actual.data();
              tx.set(docRef, nuevoPerfil);
              return nuevoPerfil;
            });
            if (auth.currentUser?.uid === user.uid) setPerfil(perfilFinal);
          } catch (e) {
            console.error('No se pudo crear el perfil de usuario:', e);
          }
        }
      }, (e) => {
        console.error('No se pudo leer el perfil de usuario:', e);
      });
    });
    return () => {
      if (dejarDeEscucharPerfil) dejarDeEscucharPerfil();
      unsub();
    };
  }, []);

  const recargarPerfil = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    try {
      const snap = await getDoc(doc(db, 'usuarios', uid));
      if (snap.exists() && auth.currentUser?.uid === uid) setPerfil(snap.data());
    } catch (e) {}
  }, []);

  return { usuario, perfil, recargarPerfil };
}
