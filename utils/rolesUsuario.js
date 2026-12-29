// utils/rolesUsuario.js
// Fuente única de los correos con rol de Super Admin permanente.
// La comparación es EXACTA: nunca usar includes()/startsWith(), porque cualquiera
// podría registrarse con un correo que contenga el nombre del taller.
// Para dar permisos a otra persona, usar Gestión de Usuarios (campo `rol` del perfil).

export const CORREOS_SUPER_ADMIN = [
  'andres.novus59249@gmail.com',
  'marshallcell@gmail.com'
];

export function esCorreoSuperAdmin(email) {
  return CORREOS_SUPER_ADMIN.includes(String(email || '').trim().toLowerCase());
}
