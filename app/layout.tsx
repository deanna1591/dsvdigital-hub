import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DSV Digital Hub — Points & Redemption",
  description: "Employee engagement portal for DSV Digital",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-64.png", type: "image/png", sizes: "64x64" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@0,300..900;1,300..900&family=DM+Sans:wght@300..900&display=swap"
        />
        {/*
          Applies the theme before first paint so dark-mode users never see a
          white flash. Runs synchronously in <head>, ahead of any rendering.
          Stored preference wins; otherwise follow the OS.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('dsv-theme');var d=t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;if(d)document.documentElement.classList.add('dark');}catch(e){}})();`,
          }}
        />
      </head>
      <body className="font-sans bg-cream text-ink min-h-screen">{children}</body>
    </html>
  );
}
