export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.hostname === 'pasty-773.pages.dev' || url.hostname.endsWith('.pages.dev')) {
    url.hostname = 'pasty.site';
    url.protocol = 'https:';
    return Response.redirect(url.toString(), 301);
  }
  return context.next();
}
