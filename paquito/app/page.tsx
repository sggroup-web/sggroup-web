import { Header } from '@/components/Header';
import { Hero } from '@/components/Hero';
import { TiendaInicio } from '@/components/TiendaInicio';
import { Social } from '@/components/Social';
import { ContactForm } from '@/components/ContactForm';
import { Footer } from '@/components/Footer';
import { MasPaquito } from '@/components/MasPaquito';
import { Gallery } from '@/components/Gallery';
import { StlTeaser } from '@/components/StlTeaser';
import { MakersTeaser } from '@/components/MakersTeaser';
import { Hubs } from '@/components/Hubs';
import { EnlacesViejos } from '@/components/EnlacesViejos';

export default function Home() {
  return (
    <>
      <Header />
      <main id="contenido">
        <Hero />
        <TiendaInicio />
        <Gallery />
        <StlTeaser />
        <MakersTeaser />
        <MasPaquito />
        <Social />
        <ContactForm />
      </main>
      <Footer />
      <Hubs />
      <EnlacesViejos />
    </>
  );
}
