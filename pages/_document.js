import { Html, Head, Main, NextScript } from "next/document";

// Viewport is set in _app.js via next/head (dedupes with Next.js default).
export default function Document() {
  return (
    <Html lang="en">
      <Head />
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
