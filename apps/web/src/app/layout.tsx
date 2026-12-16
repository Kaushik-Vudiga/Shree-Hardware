import '@fontsource-variable/inter/index.css';
import './styles.css';
import type { ReactNode } from 'react';
export const metadata = {
  title: 'Shree Hardware',
  description: 'Tools and building materials for local delivery.',
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
