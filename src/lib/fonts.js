import { Inter, JetBrains_Mono } from "next/font/google";

/** Titles, navigation and interface text. The optical-size axis tightens it at display sizes. */
const inter = Inter({
  subsets: ["latin", "latin-ext"],
  axes: ["opsz"],
  variable: "--font-inter",
  display: "swap",
});

/** The brand voice: wordmark, headlines and short descriptions. */
const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin", "latin-ext"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const fontVariables = `${inter.variable} ${jetBrainsMono.variable}`;
