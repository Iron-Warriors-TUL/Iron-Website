/*
 * Stałe napisy strony publicznej (poza treściami z CMS). Kluczem jest polski tekst;
 * tłumaczenia trafiają do tej samej tabeli co treści z CMS (automatycznie i z panelu).
 * Nowy napis w komponencie = dopisz go tutaj, inaczej typ UiText go nie przepuści.
 */
export const UI_TEXTS = [
  // Nawigacja i układ
  'Iron Warriors – strona główna',
  'Główna nawigacja',
  'Menu mobilne',
  'Otwórz menu',
  'Zamknij menu',
  'Wybór języka',
  'Zmień język',
  'Wróć na górę strony',
  'Wczytywanie strony…',
  'SOCIAL MEDIA',
  'ADRES',
  // Zdjęcia, galerie, broszura
  'Poprzednie zdjęcie',
  'Następne zdjęcie',
  'Zamknij podgląd',
  'Poprzednia strona',
  'Następna strona',
  'Kliknij stronę, aby ją powiększyć',
  'Film Iron Warriors',
  'Mapa dojazdu do Iron Warriors',
  // Bloki treści
  'Oferta sponsorska',
  'Dowiedz się więcej →',
  'Najlepszy wynik',
  'Informacja o dofinansowaniu',
  'Logotypy instytucji finansującej',
  'Brak wpisów.',
  'Zespół',
  'Wróć do bloga',
  'Partnerzy',
  'Lata realizacji projektów',
  // Tytuły stron
  'Blog',
  'Bolidy',
  'Bolid',
  'Dołącz do nas',
  'Kontakt',
  'Projekty',
  'Zostań partnerem',
  'Iron Warriors Team',
  // Kraje (flagi przy osiągnięciach)
  'Polska',
  'Francja',
  'Wielka Brytania',
  'Finlandia',
  'Holandia',
  // Błędy
  'Błąd 404',
  'Nie znaleziono strony',
  'Strona, której szukasz, nie istnieje lub została przeniesiona.',
  'Wróć na stronę główną',
  'Coś poszło nie tak',
  'Nie udało się wczytać strony',
  'Spróbuj ponownie za chwilę. Jeśli problem będzie się powtarzał, skontaktuj się z nami.',
  'Spróbuj ponownie',
  // Metadane
  'Rekordziści polski w jeździe na kropelkę benzyny',
  'Iron Warriors – studenckie koło naukowe Politechniki Łódzkiej budujące superoszczędne bolidy Eco Arrow. Rekord Polski: 837 km/l benzyny i 2267 km/l w kategorii elektrycznej.',
  'Bolid Eco Arrow',
] as const

export type UiText = (typeof UI_TEXTS)[number]

/** Słownik napisów dla jednego języka (polski: tekst = klucz). */
export type UiDictionary = Partial<Record<UiText, string>>

export function makeT(dictionary: UiDictionary) {
  return (text: UiText): string => dictionary[text] || text
}
