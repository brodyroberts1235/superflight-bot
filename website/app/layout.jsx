import "./globals.css";
import Link from "next/link";
import { currentUser } from "@/lib/session";
import Nav from "./nav";
import { Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata = {
  title: "336 SuperFlight",
  description: "Your SuperFlight spot, skips, Status and event check-in - the same as the Roster Bot in Discord.",
};

export const viewport = { width: "device-width", initialScale: 1, themeColor: "#13223f" };

export default async function RootLayout({ children }) {
  const user = await currentUser();
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <header className="top">
          <div className="wrap top-in">
            <Link href="/" className="brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="" width="34" height="34" className="logo" />
              <span className="brand-text">336 SuperFlight</span>
            </Link>
            {user && <Nav name={user.name} />}
          </div>
        </header>
        <main className="wrap main">{children}</main>
        <footer className="wrap foot">
          <a href="/privacy">Privacy</a>
        </footer>
      </body>
    </html>
  );
}
