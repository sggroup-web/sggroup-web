import { Header } from '@/components/Header';
import { Hero } from '@/components/Hero';
import { Services } from '@/components/Services';
import { Gallery } from '@/components/Gallery';
import { Process } from '@/components/Process';
import { NfcDemo } from '@/components/NfcDemo';
import { Llavero } from '@/components/Llavero';
import { Planes } from '@/components/Planes';
import { StlTeaser } from '@/components/StlTeaser';
import { MakersTeaser } from '@/components/MakersTeaser';
import { Social } from '@/components/Social';
import { ContactForm } from '@/components/ContactForm';
import { Footer } from '@/components/Footer';
import { Motion } from '@/components/Motion';
import { QrHub, LinkNotice } from '@/components/hub/QrHub';
import { LegalDialog } from '@/components/hub/LegalDialog';
import { MakerCalc } from '@/components/hub/MakerCalc';

export default function Home() {
  return (
    <>
      <Header />
      <main id="contenido">
        <Hero />
        <Services />
        <Gallery />
        <Process />
        <NfcDemo />
        <Llavero />
        <Planes />
        <StlTeaser />
        <MakersTeaser />
        <Social />
        <ContactForm />
      </main>
      <Footer />
      <Motion />
      <QrHub />
      <LinkNotice />
      <LegalDialog />
      <MakerCalc />
    </>
  );
}
