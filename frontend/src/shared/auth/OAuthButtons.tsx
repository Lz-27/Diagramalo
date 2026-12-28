import {
  isOAuthProviderEnabled,
  oauthStartUrl,
  type OAuthProvider,
} from './authClient.ts'

interface OAuthProviderDef {
  readonly id: OAuthProvider
  readonly label: string
  readonly icon: string
}

const PROVIDERS: readonly OAuthProviderDef[] = [
  { id: 'google', label: 'Google', icon: 'bi-google' },
  { id: 'github', label: 'GitHub', icon: 'bi-github' },
]

export interface OAuthButtonsProps {
  /** Ruta interna a la que volver tras completar el OAuth. */
  next?: string | null
}

/**
 * Botones de acceso con Google y GitHub. Si el entorno no declara las
 * credenciales OAuth, se muestran desactivados con una etiqueta clara.
 */
export function OAuthButtons({ next }: OAuthButtonsProps) {
  return (
    <div className="oauth-block">
      <div className="oauth-divider" role="separator" aria-label="Otros métodos de acceso">
        <span>o continúa con</span>
      </div>
      <div className="oauth-grid">
        {PROVIDERS.map((provider) => {
          if (!isOAuthProviderEnabled(provider.id)) {
            return (
              <button
                key={provider.id}
                type="button"
                className="btn oauth-btn oauth-btn--disabled"
                disabled
                aria-label={`${provider.label} no configurado en este entorno`}
                title={`El acceso con ${provider.label} no está configurado en este entorno.`}
              >
                <i className={`bi ${provider.icon}`} aria-hidden="true"></i>
                <span>{provider.label}</span>
                <span className="oauth-btn__tag">No configurado</span>
              </button>
            )
          }
          return (
            <a
              key={provider.id}
              className="btn oauth-btn"
              href={oauthStartUrl(provider.id, next)}
            >
              <i className={`bi ${provider.icon}`} aria-hidden="true"></i>
              <span>Continuar con {provider.label}</span>
            </a>
          )
        })}
      </div>
    </div>
  )
}
