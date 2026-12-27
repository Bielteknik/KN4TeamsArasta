import type { Metadata } from 'next';
import '../index.css';

export const metadata: Metadata = {
  title: "ARASTA — El Emeği & Göz Nuru | Türkiye'nin El Emeği Pazaryeri",
  description:
    "El Emeği & Göz Nuru: Türkiye'nin dört bir yanından bağımsız ustalar, kadın kooperatifleri ve el emeği atölyelerinin modern pazaryeri.",
  openGraph: {
    title: "ARASTA — El Emeği & Göz Nuru | Türkiye'nin El Emeği Pazaryeri",
    description:
      'El Emeği & Göz Nuru: iğne oyasından amigurumiden düğün hatıralarına ve ahşap oyuncağa kadar doğrudan üreticiden alışveriş.',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;1,400;1,500;1,600&family=Nunito+Sans:ital,opsz,wght@0,6..12,400;0,6..12,500;0,6..12,600;0,6..12,700;0,6..12,800;1,6..12,400&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
