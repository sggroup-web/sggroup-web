// La app pública se retiró: quien la tenga instalada llega a la página principal.
export function GET() {
  return Response.redirect('https://paquitolife3d.com.mx/', 308);
}
