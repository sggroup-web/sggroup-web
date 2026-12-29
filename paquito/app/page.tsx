import { Header } from '@/components/Header';
import { Hero } from '@/components/Hero';
import { TiendaInicio } from '@/components/TiendaInicio';
import { Services } from '@/components/Services';
import { Gallery } from '@/components/Gallery';
import { NfcDemo } from '@/components/NfcDemo';
import { Llavero } from '@/components/Llavero';
import { Planes } from '@/components/Planes';
import { StlTeaser } from '@/components/StlTeaser';
import { MakersTeaser } from '@/components/MakersTeaser';
import { Resources } from '@/components/Resources';
import { Social } from '@/components/Social';
import { ContactForm } from '@/components/ContactForm';
import { Footer } from '@/components/Footer';
import { Motion } from '@/components/Motion';
import { QrHub, LinkNotice } from '@/components/hub/QrHub';
import { LegalDialog } from '@/components/hub/LegalDialog';
import { MakerCalc } from '@/components/hub/MakerCalc';
import { GuideDialog } from '@/components/hub/GuideDialog';
import { LibraryDialog } from '@/components/hub/LibraryDialog';

export default function Home() {
  return (
    <>
      <Header />
      <main id="contenido">
        <Hero />
        <TiendaInicio />
        <Gallery />
        <Services />
        <NfcDemo />
        <Llavero />
        <Planes />
        <StlTeaser />
        <MakersTeaser />
        <Resources />
        <Social />
        <ContactForm />
      </main>
      <Footer />
      <Motion />
      <QrHub />
      <LinkNotice />
      <LegalDialog />
      <MakerCalc />
      <GuideDialog />
      <LibraryDialog />
    </>
  );
}
