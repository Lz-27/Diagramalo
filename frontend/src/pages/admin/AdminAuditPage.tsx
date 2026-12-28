/** Auditoría: reservada por RBAC; su fuente de datos llega en la Fase 6. */
export function AdminAuditPage() {
  return (
    <div className="app-page admin-page">
      <section className="app-hero" aria-labelledby="admin-audit-title">
        <div>
          <span className="app-eyebrow">Administración</span>
          <h1 className="app-title" id="admin-audit-title">
            Auditoría
          </h1>
          <p className="app-lead">
            Registro de acciones sensibles sobre cuentas, roles y configuración.
          </p>
        </div>
      </section>

      <section className="admin-placeholder" aria-label="Auditoría en preparación">
        <span className="admin-placeholder__icon" aria-hidden="true">
          <i className="bi bi-journal-text"></i>
        </span>
        <h2 className="admin-placeholder__title">Registro de auditoría en preparación</h2>
        <p className="admin-placeholder__text">
          El endpoint de auditoría se implementará en la Fase 6 junto con el panel
          administrativo completo. Tu permiso <code>audit:read</code> ya está
          verificado, así que esta sección se activará automáticamente.
        </p>
      </section>
    </div>
  )
}
