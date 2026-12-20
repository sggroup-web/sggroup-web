// Diseños ya cargados del generador de stands (todo se puede cambiar después).

export type SocialId = 'instagram' | 'facebook' | 'tiktok' | 'whatsapp' | 'youtube' | 'linkedin' | 'web';

export const SOCIALS: { id: SocialId; label: string }[] = [
  { id: 'instagram', label: 'Instagram' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'web', label: 'Página web' },
];

export const PRO_ICON_LABELS: Record<string, string> = {
  manzana: 'Manzana',
  cruz: 'Cruz médica',
  diente: 'Diente',
  engrane: 'Engrane',
  balanza: 'Balanza',
  calculadora: 'Calculadora',
  corazon: 'Corazón',
  enfermeria: 'Corazón con cruz',
  huella: 'Huellita',
  casa: 'Casa',
  gorro: 'Gorro de chef',
  camara: 'Cámara',
  estrella: 'Estrella',
  ninguno: 'Sin ícono',
};

export type Preset = {
  id: string;
  label: string;
  theme: string;
  objects: [string, string];
  icon: string;
  title: string;
  name: string;
  subtitle: string;
  socials: SocialId[];
};

export const PRESETS: Preset[] = [
  {
    id: 'maestra',
    theme: 'pizarron',
    objects: ['libros-manzana', 'lapicero'],
    label: 'Maestra / Maestro',
    icon: 'manzana',
    title: 'Mtra.',
    name: 'Laura Gómez',
    subtitle: 'Educación Primaria',
    socials: ['facebook', 'whatsapp', 'instagram'],
  },
  {
    id: 'doctor',
    theme: 'portapapeles',
    objects: ['botiquin', 'frasco'],
    label: 'Doctor / Doctora',
    icon: 'cruz',
    title: 'Dr.',
    name: 'Carlos Ruiz',
    subtitle: 'Médico General',
    socials: ['whatsapp', 'facebook', 'instagram'],
  },
  {
    id: 'dentista',
    theme: 'muela',
    objects: ['muela', 'cepillos'],
    label: 'Dentista',
    icon: 'diente',
    title: 'Dra.',
    name: 'Ana López',
    subtitle: 'Cirujano Dentista',
    socials: ['whatsapp', 'instagram', 'facebook'],
  },
  {
    id: 'ingeniero',
    theme: 'plano',
    objects: ['casco', 'engrane'],
    label: 'Ingeniero / Ingeniera',
    icon: 'engrane',
    title: 'Ing.',
    name: 'Miguel Torres',
    subtitle: 'Ingeniero Civil',
    socials: ['linkedin', 'whatsapp', 'web'],
  },
  {
    id: 'arquitecto',
    theme: 'casa',
    objects: ['casita', 'lapicero'],
    label: 'Arquitecto / Arquitecta',
    icon: 'casa',
    title: 'Arq.',
    name: 'Sofía Ramírez',
    subtitle: 'Arquitectura y Diseño',
    socials: ['instagram', 'linkedin', 'web'],
  },
  {
    id: 'abogado',
    theme: 'templo',
    objects: ['libros-ley', 'balanza'],
    label: 'Abogado / Abogada',
    icon: 'balanza',
    title: 'Lic.',
    name: 'Jorge Méndez',
    subtitle: 'Abogado',
    socials: ['whatsapp', 'linkedin', 'facebook'],
  },
  {
    id: 'contador',
    theme: 'calculadora',
    objects: ['calculadora', 'dinero'],
    label: 'Contador / Contadora',
    icon: 'calculadora',
    title: 'C.P.',
    name: 'Patricia Díaz',
    subtitle: 'Contador Público',
    socials: ['whatsapp', 'linkedin', 'facebook'],
  },
  {
    id: 'psicologo',
    theme: 'nube',
    objects: ['cactus', 'corazon'],
    label: 'Psicólogo / Psicóloga',
    icon: 'corazon',
    title: 'Psic.',
    name: 'Daniela Cruz',
    subtitle: 'Psicóloga Clínica',
    socials: ['instagram', 'whatsapp', 'facebook'],
  },
  {
    id: 'enfermera',
    theme: 'portapapeles',
    objects: ['frasco', 'corazon'],
    label: 'Enfermera / Enfermero',
    icon: 'enfermeria',
    title: 'Enf.',
    name: 'María Pérez',
    subtitle: 'Enfermería',
    socials: ['whatsapp', 'facebook', 'instagram'],
  },
  {
    id: 'veterinario',
    theme: 'hueso',
    objects: ['plato', 'corazon'],
    label: 'Veterinario / Veterinaria',
    icon: 'huella',
    title: 'MVZ',
    name: 'Luis Herrera',
    subtitle: 'Médico Veterinario',
    socials: ['instagram', 'facebook', 'whatsapp'],
  },
  {
    id: 'chef',
    theme: 'tabla',
    objects: ['cupcake', 'sarten'],
    label: 'Chef / Repostería',
    icon: 'gorro',
    title: 'Chef',
    name: 'Andrés Vega',
    subtitle: 'Cocina y Repostería',
    socials: ['instagram', 'tiktok', 'facebook'],
  },
  {
    id: 'fotografo',
    theme: 'camara',
    objects: ['camara', 'lente'],
    label: 'Fotógrafo / Fotógrafa',
    icon: 'camara',
    title: '',
    name: 'Valeria Soto',
    subtitle: 'Fotografía',
    socials: ['instagram', 'tiktok', 'facebook'],
  },
  {
    id: 'negocio',
    theme: 'tienda',
    objects: ['regalos', 'bolsa'],
    label: 'Negocio',
    icon: 'estrella',
    title: '',
    name: 'Tu negocio',
    subtitle: 'Escanea y síguenos',
    socials: ['instagram', 'facebook', 'tiktok', 'whatsapp'],
  },
];
