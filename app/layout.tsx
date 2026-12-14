import { IBM_Plex_Mono, Source_Sans_3 } from "next/font/google";
import "./globals.css";
const sans = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-source-sans",
});
const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-plex-mono",
});
export const metadata = {
  title: "Qubit — Quantum Key Distribution Simulator",
  description:
    "See how two people can share a secret key and tell if anyone is listening.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={sans.variable + " " + mono.variable}>
      <body>{children}</body>
    </html>
  );
}
