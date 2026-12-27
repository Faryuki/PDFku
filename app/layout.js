import "./globals.css";
export const metadata = { title: "PDFku", description: "Gabung, kompres, dan konversi PDF di browser" };
export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
