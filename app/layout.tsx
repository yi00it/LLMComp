import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LLM Compare",
  description: "Compare responses from OpenAI, Claude, Gemini, and Grok side by side",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        {children}
      </body>
    </html>
  );
}
