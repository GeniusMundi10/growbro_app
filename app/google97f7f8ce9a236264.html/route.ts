export async function GET() {
  return new Response('google-site-verification: google97f7f8ce9a236264.html', {
    headers: {
      'Content-Type': 'text/html',
    },
  });
}
