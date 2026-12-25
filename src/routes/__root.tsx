import { createRootRoute, HeadContent, Outlet, Scripts, useRouterState } from "@tanstack/react-router";
import "@fontsource-variable/outfit";
import "@fontsource-variable/public-sans";
import "@fontsource/fira-code/400.css";
import "@fontsource/fira-code/600.css";
import "remixicon/fonts/remixicon.css";
import "../styles/site.css";
import { extractLocaleFromPathname, LOCALE_DESCRIPTORS } from "../lib/i18n-prefix-seo";
import { CLARITY_ID, GA4_ID } from "../lib/telemetry";

function RootDocument() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const locale = extractLocaleFromPathname(pathname);
  const desc = LOCALE_DESCRIPTORS[locale] || LOCALE_DESCRIPTORS.en;
  return (
    <html lang={desc.htmlLang}>
      <head>
        <HeadContent />
      </head>
      <body>
        <Outlet />
        <Scripts />
      </body>
    </html>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "RouteHarrier · 2026 Route Optimization, Fleet GPS & TMS Pricing" },
    ],
    scripts: [
      {
        children: `if(location.hostname==='routeharrier.windseed.app'&&!navigator.webdriver){
window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${GA4_ID}',{send_page_view:true});
var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=${GA4_ID}';document.head.appendChild(s);
(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src='https://www.clarity.ms/tag/'+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,'clarity','script','${CLARITY_ID}');
}`,
      },
    ],
  }),
  component: RootDocument,
});
