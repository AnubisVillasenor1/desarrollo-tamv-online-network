import { Suspense } from 'react'
import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { DocumentLanguage } from '@/components/shared/document-language'
import { AnalyticsConsent } from '@/components/privacy/analytics-consent'
import { getSiteOrigin } from '@/lib/seo'
import './globals.css'
import './memberships.css'
import './visuals.css'
import './evidence.css'
import './standard.css'
import './pearl.css'
import './navigation.css'
import './portal/integraciones/integration-hub.css'

// Fuentes servidas desde el propio paquete (OFL-1.1): la compilación y la
// visita no dependen de Google Fonts.
const sans = localFont({
  src: '../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2',
  weight: '100 1000',
  display: 'swap',
  variable: '--font-dm-sans',
})

const serif = localFont({
  src: [
    { path: '../node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: '../node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2', weight: '400', style: 'italic' },
  ],
  display: 'swap',
  variable: '--font-instrument-serif',
})

export const metadata: Metadata = {
  metadataBase: new URL(getSiteOrigin()),
  title: {
    default: 'TAMV Online Network — Investigación, tecnología y memoria viva',
    template: '%s | TAMV Online Network',
  },
  description:
    'Iniciativa mexicana independiente de investigación, tecnología y memoria territorial. Conocimiento con contexto, tecnología con responsabilidad.',
  applicationName: 'TAMV Online Network',
  generator: 'Next.js',
  openGraph: {
    type: 'website',
    locale: 'es_MX',
    siteName: 'TAMV Online Network',
    title: 'TAMV Online Network — El futuro digital necesita raíces',
    description:
      'Investigación, tecnología y memoria territorial desde México y Latinoamérica.',
    images: [{ url: '/tamv-official.jpg', alt: 'Logotipo oficial de TAMV Online Network' }],
  },
  twitter: {
    card: 'summary',
    title: 'TAMV Online Network',
    description: 'Investigación, tecnología y memoria territorial desde México.',
  },
  icons: {
    icon: [{ url: '/tamv-official.jpg', type: 'image/jpeg' }],
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#FDFCFA',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" className={`${sans.variable} ${serif.variable} bg-background`} suppressHydrationWarning>
      <body className="antialiased">
        <Suspense fallback={null}><DocumentLanguage /></Suspense>
        {children}
        {process.env.NODE_ENV === "production" && <AnalyticsConsent />}
      </body>
    </html>
  )
}
