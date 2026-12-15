import { createStore } from './store'

/**
 * Language switch for the site's headings, navigation and buttons.
 * Body copy stays in English. Kinyarwanda and German strings should be
 * reviewed by Aroi; edit them here.
 */
export type Lang = 'en' | 'rw' | 'de'
export const LANGS: { id: Lang; label: string }[] = [
  { id: 'en', label: 'EN' },
  { id: 'rw', label: 'RW' },
  { id: 'de', label: 'DE' },
]

const dict: Record<Exclude<Lang, 'en'>, Record<string, string>> = {
  rw: {
    About: 'Ibyanjye',
    Experience: 'Uburambe',
    Skills: 'Ubumenyi',
    Projects: 'Imishinga',
    Contact: 'Twandikire',
    Guestbook: 'Igitabo cy’abashyitsi',
    Search: 'Shakisha',
    'Selected work': 'Ibikorwa byatoranyijwe',
    'Things I': 'Ibyo',
    'have shipped': 'nakoze',
    'Leave a word': 'Siga ijambo',
    'in the sky': 'mu kirere',
    'Case notes': 'Ibisobanuro',
    'Live preview': 'Reba ako kanya',
    'Visit site': 'Sura urubuga',
    Source: 'Kode',
    'Download my CV': 'Kuramo CV yanjye',
    'Book a call': 'Tegura ikiganiro',
    'Ask about me': 'Mbaza ibyanjye',
    'Send up': 'Ohereza',
    'Open to work': 'Niteguye akazi',
    'Code activity': 'Ibikorwa bya kode',
    'Shipping,': 'Nkora,',
    'every week': 'buri cyumweru',
  },
  de: {
    About: 'Über mich',
    Experience: 'Erfahrung',
    Skills: 'Fähigkeiten',
    Projects: 'Projekte',
    Contact: 'Kontakt',
    Guestbook: 'Gästebuch',
    Search: 'Suche',
    'Selected work': 'Ausgewählte Arbeiten',
    'Things I': 'Was ich',
    'have shipped': 'gebaut habe',
    'Leave a word': 'Hinterlass ein Wort',
    'in the sky': 'am Himmel',
    'Case notes': 'Fallstudie',
    'Live preview': 'Live-Vorschau',
    'Visit site': 'Website öffnen',
    Source: 'Quellcode',
    'Download my CV': 'Lebenslauf laden',
    'Book a call': 'Gespräch buchen',
    'Ask about me': 'Frag über mich',
    'Send up': 'Hochschicken',
    'Open to work': 'Offen für Arbeit',
    'Code activity': 'Code-Aktivität',
    'Shipping,': 'Ich liefere,',
    'every week': 'jede Woche',
  },
}

export const lang = createStore<Lang>('aroi-lang', 'en', (l) => {
  document.documentElement.lang = l === 'rw' ? 'rw' : l
})

export const translate = (l: Lang, s: string) => (l === 'en' ? s : (dict[l][s] ?? s))

export function useT() {
  const l = lang.use()
  return (s: string) => translate(l, s)
}
