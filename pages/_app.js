import Head from "next/head";
import "../styles/globals.css";
import { GiftFlowProvider } from "@/components/gift-flow";

export default function App({ Component, pageProps }) {
  return (
    <>
      <Head>
        {/* Proper mobile viewport: initial-scale=1 stops iOS zooming out,
            viewport-fit=cover lets the layout use the full screen incl.
            notches (safe-area insets are applied in the page container).
            next/head dedupes this with the Next.js default viewport. */}
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
      </Head>
      <GiftFlowProvider>
        <Component {...pageProps} />
      </GiftFlowProvider>
    </>
  );
}
