import "./globals.css";
import { AppShell } from "./components/app-shell";

export const metadata = {
  title: "LUMINOTEST Dashboard",
  description: "Panel Administrativo",
  icons: {
    icon: "/logo_superior.png",
    shortcut: "/logo_superior.png",
    apple: "/logo_superior.png"
  }
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}

