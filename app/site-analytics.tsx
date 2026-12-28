'use client';

import { useEffect, useState, useRef } from 'react';
import { usePathname } from 'next/navigation';
import Script from 'next/script';

const measurementId = process.env.NEXT_PUBLIC_GAL_GA4_ID ?? 'G-NK1RDC7X68';
const domain = 'gentleartleadership.com';
const pages = new Map([
  ['/', 'Gentle Art Leadership'],
]);

type TagWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
};

function initialize(id: string, context: Record<string, string>) {
  const w = window as TagWindow;
  w.dataLayer ??= [];
  w.gtag ??= function () {
    // Google Tag consumes an arguments object for each queued command.
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer!.push(arguments);
  };
  // New Google tags can fire at initialization, before a config command.
  w.gtag('set', {
    ...context,
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  w.gtag('js', new Date());
  w.gtag('config', id, { send_page_view: false });
  return w.gtag;
}

// Use manual page views. Keep enhanced measurement off for this stream.
export default function SiteAnalytics() {
  const path = usePathname();
  const [enabled, setEnabled] = useState(false);
  const initialized = useRef(false);
  const paused = useRef(false);
  useEffect(() => {
    if (!measurementId || !/^G-[A-Z0-9]{10}$/.test(measurementId)) return;
    if (![domain, 'www.' + domain].includes(location.hostname)) return;
    if ((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return;
    const w = window as TagWindow;
    const disabled = ('ga-disable-' + measurementId);
    const title = pages.get(path);
    if (!paused.current && Reflect.get(w, disabled) === true) return;
    if (!title) {
      if (initialized.current) {
        paused.current = true;
        Reflect.set(w, disabled, true);
      }
      return;
    }
    if (paused.current) {
      Reflect.set(w, disabled, false);
      paused.current = false;
    }
    const url = new URL(path, location.origin);
    const query = new URLSearchParams(location.search);
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
      const value = query.get(key);
      if (value && /^[a-z0-9_-]{1,80}$/i.test(value)) url.searchParams.set(key, value);
    }
    const context = {
      page_location: url.href,
      page_title: title,
      page_referrer: document.referrer ? new URL(document.referrer).origin : '',
    };
    const tag = initialized.current && w.gtag ? w.gtag : initialize(measurementId, context);
    initialized.current = true;
    setEnabled(true);
    tag('set', context);
    tag('event', 'page_view', { ...context, send_to: measurementId });
    function onBookLink(event: MouseEvent) {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(link instanceof HTMLAnchorElement)) return;
      const target = new URL(link.href);
      const product = target.hostname === 'www.amazon.com'
        ? target.pathname.match(/^\/dp\/([A-Z0-9]{10})\/?$/)
        : target.hostname === 'loja.uiclap.com'
          ? target.pathname.match(/^\/titulo\/(ua[0-9]+)\/?$/) : null;
      if (product) tag('event', 'book_link_click', {
        send_to: measurementId, retailer: target.hostname, book_id: product[1],
      });
    }
    document.addEventListener('click', onBookLink, true);
    return () => document.removeEventListener('click', onBookLink, true);
  }, [path]);

  return enabled ? (
    <Script id="site-ga4" strategy="afterInteractive"
      src={'https://www.googletagmanager.com/gtag/js?id=' + measurementId} />
  ) : null;
}
