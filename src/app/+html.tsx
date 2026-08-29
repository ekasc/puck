import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `window.ethereum=window.ethereum||{};try{window.ethereum.selectedAddress=window.ethereum.selectedAddress}catch(e){}
window.addEventListener('error',function(e){if(e.message&&e.message.includes('selectedAddress'))e.preventDefault()});
window.addEventListener('unhandledrejection',function(e){if(e.reason==null)e.preventDefault()});`,
          }}
        />
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover, shrink-to-fit=no"
        />
        <meta name="theme-color" content="#f4f0e8" media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content="#11120f" media="(prefers-color-scheme: dark)" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Puck" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="apple-touch-icon" href="/icons/puck-512.png" />
        <link rel="icon" href="/favicon.png" type="image/png" />
        <ScrollViewStyleReset />
      </head>
      <body>{children}</body>
    </html>
  );
}
