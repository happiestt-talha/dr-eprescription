import "./globals.css";
import { Providers } from "@/components/providers";
import { InlineScript } from "@/components/ui/inline-script";
import { DENSITY_SCRIPT } from "@/lib/density";
import { fontVariables } from "@/lib/fonts";

export const metadata = {
  title: { default: "MedScript · E-prescription", template: "%s · MedScript" },
  description: "Clinic management and digital prescriptions for doctors, reception staff and patients.",
};

// Fill the whole screen; bars and sheets use --safe-* (globals.css) to stay
// clear of the home indicator and camera cut-out.
export const viewport = { viewportFit: "cover" };

export default function RootLayout({ children }) {
  return (
    // next-themes sets the theme class on <html> before hydration, and
    // the script below sets the compact-lists choice.
    <html lang="en" className={`${fontVariables} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        <InlineScript html={DENSITY_SCRIPT} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
