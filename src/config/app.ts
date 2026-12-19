import rawConfig from '../../app.config.json'

export interface AppConfig {
  name: string
  shortName: string
  tagline: string
  description: string
  version: string
  url: string
  apiUrl: string
  locale: string
  currency: string
  supportEmail: string
  links: {
    github: string
    x: string
    docs: string
  }
  legal: {
    companyName: string
    termsUrl: string
    privacyUrl: string
  }
}

export const appConfig: AppConfig = rawConfig

export function getPocketBaseUrl(): string {
  const envUrl = import.meta.env.VITE_PB_URL
  if (typeof envUrl === 'string' && envUrl.trim().length > 0) {
    return envUrl.trim().replace(/\/+$/, '')
  }
  return appConfig.apiUrl.replace(/\/+$/, '')
}
