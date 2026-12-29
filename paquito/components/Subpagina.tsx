import { Header } from './Header';
import { Footer } from './Footer';
import { Hubs } from './Hubs';

/** Estructura de las subpáginas (A tu medida, NFC y QR, Material de apoyo): mismo menú, pie y ventanas que el inicio. */
export function Subpagina({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main id="contenido" className="subpagina">
        {children}
      </main>
      <Footer />
      <Hubs />
    </>
  );
}
