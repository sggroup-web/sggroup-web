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
  icon: string;
  title: string;
  name: string;
  subtitle: string;
  socials: SocialId[];
};

export const PRESETS: Preset[] = [
  {
    id: 'maestra',
    label: 'Maestra / Maestro',
    icon: 'manzana',
    title: 'Mtra.',
    name: 'Laura Gómez',
    subtitle: 'Educación Primaria',
    socials: ['facebook', 'whatsapp', 'instagram'],
  },
  {
    id: 'doctor',
    label: 'Doctor / Doctora',
    icon: 'cruz',
    title: 'Dr.',
    name: 'Carlos Ruiz',
    subtitle: 'Médico General',
    socials: ['whatsapp', 'facebook', 'instagram'],
  },
  {
    id: 'dentista',
    label: 'Dentista',
    icon: 'diente',
    title: 'Dra.',
    name: 'Ana López',
    subtitle: 'Cirujano Dentista',
    socials: ['whatsapp', 'instagram', 'facebook'],
  },
  {
    id: 'ingeniero',
    label: 'Ingeniero / Ingeniera',
    icon: 'engrane',
    title: 'Ing.',
    name: 'Miguel Torres',
    subtitle: 'Ingeniero Civil',
    socials: ['linkedin', 'whatsapp', 'web'],
  },
  {
    id: 'arquitecto',
    label: 'Arquitecto / Arquitecta',
    icon: 'casa',
    title: 'Arq.',
    name: 'Sofía Ramírez',
    subtitle: 'Arquitectura y Diseño',
    socials: ['instagram', 'linkedin', 'web'],
  },
  {
    id: 'abogado',
    label: 'Abogado / Abogada',
    icon: 'balanza',
    title: 'Lic.',
    name: 'Jorge Méndez',
    subtitle: 'Abogado',
    socials: ['whatsapp', 'linkedin', 'facebook'],
  },
  {
    id: 'contador',
    label: 'Contador / Contadora',
    icon: 'calculadora',
    title: 'C.P.',
    name: 'Patricia Díaz',
    subtitle: 'Contador Público',
    socials: ['whatsapp', 'linkedin', 'facebook'],
  },
  {
    id: 'psicologo',
    label: 'Psicólogo / Psicóloga',
    icon: 'corazon',
    title: 'Psic.',
    name: 'Daniela Cruz',
    subtitle: 'Psicóloga Clínica',
    socials: ['instagram', 'whatsapp', 'facebook'],
  },
  {
    id: 'enfermera',
    label: 'Enfermera / Enfermero',
    icon: 'enfermeria',
    title: 'Enf.',
    name: 'María Pérez',
    subtitle: 'Enfermería',
    socials: ['whatsapp', 'facebook', 'instagram'],
  },
  {
    id: 'veterinario',
    label: 'Veterinario / Veterinaria',
    icon: 'huella',
    title: 'MVZ',
    name: 'Luis Herrera',
    subtitle: 'Médico Veterinario',
    socials: ['instagram', 'facebook', 'whatsapp'],
  },
  {
    id: 'chef',
    label: 'Chef / Repostería',
    icon: 'gorro',
    title: 'Chef',
    name: 'Andrés Vega',
    subtitle: 'Cocina y Repostería',
    socials: ['instagram', 'tiktok', 'facebook'],
  },
  {
    id: 'fotografo',
    label: 'Fotógrafo / Fotógrafa',
    icon: 'camara',
    title: '',
    name: 'Valeria Soto',
    subtitle: 'Fotografía',
    socials: ['instagram', 'tiktok', 'facebook'],
  },
  {
    id: 'negocio',
    label: 'Negocio',
    icon: 'estrella',
    title: '',
    name: 'Tu negocio',
    subtitle: 'Escanea y síguenos',
    socials: ['instagram', 'facebook', 'tiktok', 'whatsapp'],
  },
];
