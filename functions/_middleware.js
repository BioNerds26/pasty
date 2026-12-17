export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.hostname === 'pasty-773.pages.dev' || url.hostname.endsWith('.pages.dev')) {
    url.hostname = 'pasty.site';
    url.protocol = 'https:';
    return Response.redirect(url.toString(), 301);
  }

  const response = await context.next();

  // A hashed build file that is not there must be a 404, never the app shell. The catch-all in
  // public/_redirects ("/* /index.html 200") answers every unknown path with index.html, so during a
  // deploy window a browser asking for a bundle from the previous build gets 1,456 bytes of HTML with
  // a four-hour cache header instead of a script, and sits on a blank page with no error until that
  // header expires. Do not remove this as redundant with the redirects file: the redirects file
  // cannot express "everything except /assets".
  //
  // The test is the content type, not the status: the fallback is a 200. A real file under /assets/
  // is JavaScript, CSS, a font or an image, so anything served as text/html there is the fallback,
  // and it is replaced with a 404 that is never cached.
  if (url.pathname.startsWith('/assets/')) {
    const type = response.headers.get('content-type') || '';
    if (type.includes('text/html')) {
      return new Response('Not found', {
        status: 404,
        headers: {
          'content-type': 'text/plain; charset=utf-8',
          'cache-control': 'no-store',
          'x-content-type-options': 'nosniff',
        },
      });
    }
  }

  return response;
}
