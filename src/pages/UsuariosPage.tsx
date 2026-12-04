import { type FormEvent, useState } from 'react';
import axios from 'axios';
import { createUsuario } from '../api/client';
import type { UsuarioCreado, UserRole } from '../types';

const ROLE_OPTIONS: { value: UserRole; label: string; description: string }[] = [
  { value: 'ADMIN_SISTEMA', label: 'Administrador del sistema', description: 'Acceso total, incluida la gestión de usuarios.' },
  { value: 'COORDINACION_BIENESTAR', label: 'Coordinación de Bienestar', description: 'Admisiones, alojamiento, convivencia e informes.' },
  { value: 'ADMIN_FUNDACION', label: 'Administrador de Fundación', description: 'Gestión administrativa, financiera y de becas.' },
  { value: 'MONITORA', label: 'Monitora', description: 'Operación diaria: camas, check-in, check-out y convivencia.' },
  { value: 'TECNICO_MANTENIMIENTO', label: 'Técnico de mantenimiento', description: 'Tickets y reportes de mantenimiento.' },
  { value: 'PORTERIA', label: 'Portería', description: 'Control de ingreso y consulta de camas.' },
  { value: 'CONTABILIDAD', label: 'Contabilidad', description: 'Pagos, contratos y becas.' },
  { value: 'ASPIRANTE_RESIDENTE', label: 'Aspirante / Residente', description: 'Portal del estudiante: su solicitud y reportes.' },
  { value: 'ACUDIENTE', label: 'Acudiente', description: 'Consulta del proceso del estudiante.' },
];

type FormState = {
  correo: string;
  numeroDocumento: string;
  contrasena: string;
  confirmacion: string;
  roles: UserRole[];
};

const initialForm: FormState = {
  correo: '',
  numeroDocumento: '',
  contrasena: '',
  confirmacion: '',
  roles: [],
};

function getApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (Array.isArray(message)) return message.join('. ');
    if (typeof message === 'string') return message;
    if (!error.response) {
      return 'No fue posible conectar con el servidor. Verifica que la API esté disponible.';
    }
  }
  return 'No fue posible crear el usuario. Inténtalo nuevamente.';
}

export function UsuariosPage() {
  const [form, setForm] = useState<FormState>(initialForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<UsuarioCreado | null>(null);

  function toggleRole(role: UserRole) {
    setForm((current) => ({
      ...current,
      roles: current.roles.includes(role)
        ? current.roles.filter((item) => item !== role)
        : [...current.roles, role],
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setCreated(null);

    if (form.roles.length === 0) {
      setError('Selecciona al menos un rol para el usuario.');
      return;
    }
    if (form.contrasena.length < 9) {
      setError('La contraseña debe tener al menos 9 caracteres.');
      return;
    }
    if (form.contrasena !== form.confirmacion) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setSaving(true);
    try {
      const usuario = await createUsuario({
        correo: form.correo.trim().toLowerCase(),
        numeroDocumento: form.numeroDocumento.trim() || undefined,
        contrasena: form.contrasena,
        roles: form.roles,
      });
      setCreated(usuario);
      setForm(initialForm);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="app-shell users-page">
      <section className="admin-requests-hero">
        <div>
          <p className="admin-requests-kicker"><span aria-hidden="true" /> ADMINISTRACIÓN DEL SISTEMA</p>
          <h2>Crear usuarios</h2>
          <p>
            Registra una cuenta y asígnale su rol. El usuario podrá iniciar sesión con su correo
            o número de documento y la contraseña definida aquí.
          </p>
        </div>
      </section>

      {(error || created) && (
        <div className={error ? 'alert error' : 'alert success'} role={error ? 'alert' : 'status'}>
          {error || (
            <>
              Usuario <strong>{created?.correo}</strong> creado correctamente con el rol{' '}
              <strong>{created?.roles.join(', ')}</strong>.
            </>
          )}
        </div>
      )}

      <section className="card" style={{ display: 'block', marginBottom: '24px' }}>
        <div className="section-heading" style={{ marginBottom: '18px' }}>
          <div>
            <p className="eyebrow">Nueva cuenta</p>
            <h3>Datos del usuario</h3>
            <p className="muted">Todos los campos marcados con * son obligatorios.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '16px',
            }}
          >
            <label>
              Correo electrónico *
              <input
                type="email"
                autoComplete="off"
                required
                maxLength={150}
                placeholder="usuario@casaestudiantil.co"
                value={form.correo}
                onChange={(event) => setForm({ ...form, correo: event.target.value })}
              />
            </label>

            <label>
              Documento de identidad
              <input
                type="text"
                autoComplete="off"
                maxLength={30}
                placeholder="Opcional, también sirve para ingresar"
                value={form.numeroDocumento}
                onChange={(event) => setForm({ ...form, numeroDocumento: event.target.value })}
              />
            </label>

            <label>
              Contraseña *
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={9}
                maxLength={72}
                placeholder="Mínimo 9 caracteres"
                value={form.contrasena}
                onChange={(event) => setForm({ ...form, contrasena: event.target.value })}
              />
            </label>

            <label>
              Confirmar contraseña *
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={9}
                maxLength={72}
                placeholder="Repite la contraseña"
                value={form.confirmacion}
                onChange={(event) => setForm({ ...form, confirmacion: event.target.value })}
              />
            </label>
          </div>

          <div style={{ marginTop: '22px' }}>
            <p className="eyebrow" style={{ marginBottom: '8px' }}>Roles del usuario *</p>
            <p className="muted" style={{ marginTop: 0 }}>
              Puedes asignar más de un rol a la misma cuenta.
            </p>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: '10px',
              }}
            >
              {ROLE_OPTIONS.map((option) => {
                const checked = form.roles.includes(option.value);
                return (
                  <label
                    key={option.value}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '10px',
                      padding: '12px 14px',
                      border: checked ? '1px solid #2563eb' : '1px solid #e2e8f0',
                      background: checked ? '#eff6ff' : '#fff',
                      borderRadius: '10px',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRole(option.value)}
                      style={{ width: 'auto', marginTop: '3px' }}
                    />
                    <span>
                      <strong style={{ display: 'block', color: '#1e3a8a' }}>{option.label}</strong>
                      <small style={{ color: '#64748b' }}>{option.description}</small>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
            <button
              type="button"
              className="secondary-button"
              disabled={saving}
              onClick={() => {
                setForm(initialForm);
                setError('');
                setCreated(null);
              }}
            >
              Limpiar
            </button>
            <button type="submit" className="primary-button" disabled={saving}>
              {saving ? 'Creando usuario...' : 'Crear usuario'}
            </button>
          </div>
        </form>
      </section>

      <section className="card" style={{ display: 'block' }}>
        <p className="eyebrow">Recomendaciones</p>
        <ul className="muted" style={{ margin: 0, paddingLeft: '20px', lineHeight: 1.8 }}>
          <li>Usa contraseñas de al menos 9 caracteres y no las compartas por canales inseguros.</li>
          <li>Asigna solo los roles que la persona realmente necesita para cumplir sus funciones.</li>
          <li>El correo y el documento no se pueden repetir entre usuarios.</li>
        </ul>
      </section>

      <footer className="site-footer">
        Casa Estudiantil San Martín <span>•</span> Apoyo, bienestar y educación
      </footer>
    </main>
  );
}
