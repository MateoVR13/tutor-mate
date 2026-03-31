import './globals.css';
import 'katex/dist/katex.min.css';
import AuthProvider from '@/components/AuthProvider';

export const metadata = {
  title: 'YedaTech — Tutor de Matemáticas con IA',
  description: 'Tutor académico personalizado que usa el método socrático para guiarte en matemáticas. Aprende a tu ritmo con inteligencia artificial.',
  keywords: 'tutor, matemáticas, IA, socrático, aprendizaje personalizado',
  icons: {
    icon: '/img/favicon.png',
    shortcut: '/img/favicon.png',
    apple: '/img/favicon.png',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
