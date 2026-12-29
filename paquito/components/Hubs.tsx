import { Motion } from './Motion';
import { QrHub, LinkNotice } from './hub/QrHub';
import { LegalDialog } from './hub/LegalDialog';
import { MakerCalc } from './hub/MakerCalc';
import { GuideDialog } from './hub/GuideDialog';
import { LibraryDialog } from './hub/LibraryDialog';

/** Animaciones, botón de WhatsApp y ventanas que se abren con #enlace (Mi QR, guías, calculadora, biblioteca, aviso legal). */
export function Hubs() {
  return (
    <>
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
