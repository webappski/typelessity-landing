// The Polish words of /pl/dla-tworcow-stron (TY-FSR-WEBDEV-PAGE, C2). The facts are those of for-web-developers.content.ts, which also holds
// everything that is not translated (links, the example letter, the embed code). Prices, limits and the names of the processors are read
// from the constants of the other pages, never written here (e2e/webdev-page.spec.ts reads these files). The sentence about January 2027
// of the English list is not on the Polish page.

import { GDPR } from '../gdpr/gdpr.content';
import { HOME, PILOT_REQUESTS } from '../home/home.content';
import { WEB_DEVELOPERS } from './for-web-developers.content';

/** A sum the Polish way, as on the hub /pl: the number, a no-break space, the sign of the euro. */
const EURO = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0, maximumFractionDigits: 0 });
const price = (i: number): string => EURO.format(Number(HOME.pricing.tiers[i].price.replace(/\D/g, '')));
const requests = (i: number): string => HOME.pricing.tiers[i].bullets[0].match(/\d[\d,]*/)![0].replace(/,/g, '');

/** The short name of each processor, from the «Who» column of /gdpr: hosting, database, AI. */
const [HOSTING, DATABASE, AI] = GDPR.where.rows.map((row) => row[1].split(' ')[0]);
const SCC = 'Standardowe klauzule umowne z 2021 r. w DPA';
const WHERE = [
  ['Hosting usługi', 'UE (Frankfurt)', `${SCC} ${HOSTING}`],
  ['Baza danych: rozmowy, zgłoszenia rezerwacji, zapisy zgód', 'UE (AWS, Irlandia)', `${SCC} ${DATABASE}`],
  ['Rozumienie rozmowy i zamiana mowy na tekst', 'USA', `${SCC} ${AI}`],
  ['Wysyłka e-maili ze zgłoszeniami', 'USA', 'EU–US Data Privacy Framework i standardowe klauzule umowne z 2021 r.'],
];

const SUBS = [
  'Przetestuj Typelessity na stronie bez ryzyka.',
  'Dla małych firm.',
  'Dla rosnących firm z większą liczbą zgłoszeń.',
  'Dla dużych organizacji z dużą liczbą zgłoszeń i własnymi warunkami umowy.',
];

const EN = WEB_DEVELOPERS;

export const WEB_DEVELOPERS_PL = {
  kicker: 'Dla twórców stron',
  h1: 'Typelessity na stronach, które tworzysz dla klientów',
  capsule: `Dla osób, które tworzą strony internetowe dla firm przyjmujących rezerwacje. Typelessity to asystent AI do rezerwacji: klienci Twojego klienta mówią albo piszą, na co chcą się umówić, a Twój klient dostaje zgłoszenie rezerwacji e-mailem albo, jeśli jego system rezerwacji ma API, bezpośrednio w nim. Każda strona klienta ma osobne konto, na dane Twojego klienta, i zaczyna od planu Free Pilot: ${price(0)}, do ${PILOT_REQUESTS} zgłoszeń rezerwacji w miesiącu.`,
  price: {
    h2: 'Ile kosztuje Typelessity na jednej stronie klienta',
    tiers: EN.price.tiers.map((tier, i) => ({
      ...tier,
      price: price(i),
      ...('period' in tier ? { period: '/ mies. netto' } : {}),
      sub: SUBS[i],
      bullets: [`Do ${requests(i)} zgłoszeń rezerwacji w miesiącu`, 'Klienci mówią albo piszą, czego potrzebują', 'Wsparcie przez e-mail'],
    })),
    counts: [
      {
        strong: 'Jedno konto na jedną stronę klienta,',
        text: `na dane Twojego klienta; każde zaczyna od planu Free Pilot (${price(0)}, do ${PILOT_REQUESTS} zgłoszeń rezerwacji w miesiącu).`,
      },
      {
        strong: 'Konfigurujesz je dla swojego klienta:',
        text: 'sekcja 5.3 Warunków Typelessity obejmuje konfigurowanie usługi na stronie innej firmy i zarządzanie nią. Każde konto ma osobne logowanie do portalu Webappski. Plan płatny wybiera się według liczby zgłoszeń rezerwacji, które przychodzą ze strony tego klienta, i zamawia w portalu w sekcji „Rozliczenia” (Billing); płatne plany rozliczamy na podstawie faktury.',
      },
    ],
    link: { label: 'Co liczy się jako zgłoszenie rezerwacji i co się dzieje po przekroczeniu limitu (po angielsku)', href: EN.price.link.href },
  },
  get: {
    h2: 'Co dostaje Twój klient',
    lead: 'Zgłoszenie rezerwacji e-mailem: każda informacja podana przez osobę, która rezerwuje, ma w nim osobną linijkę. Jeśli system rezerwacji Twojego klienta ma API, te same dane mogą zamiast tego trafić do niego jako JSON (REST).',
    example: 'Przykład. Treść e-maila dla Glow Studio, wymyślonego salonu z naszego demo; kolejne linijki odpowiadają polom konfiguracji strony.',
    letterAria: 'Przykładowy e-mail ze zgłoszeniem',
    letter: EN.get.letter,
    sees: 'Gdy zgłoszenie idzie e-mailem, osoba, która rezerwuje, widzi komunikat „Zgłoszenie przyjęte” i informację, że firma skontaktuje się z nią, aby potwierdzić rezerwację.',
    demo: { label: 'Zobacz scenariusze demo (po angielsku)', href: EN.get.demo.href },
  },
  data: {
    h2: 'Dane: administratorem jest Twój klient',
    lead: 'Gdy konfigurujesz Typelessity na stronie klienta i zarządzasz nim, administratorem danych odwiedzających jest Twój klient, a Ty dbasz o to, by Twój klient był związany umową DPA (Warunki Typelessity, sekcja 5.3). I Ty, i Twój klient odpowiadacie przed nami na podstawie Warunków za korzystanie z tego konta.',
    paragraphs: [
      'Typelessity pyta o zgodę, zanim rozpocznie się czat. Jeśli odwiedzający odmówi, asystent się zamyka, a reszta strony działa dalej.',
      'Typelessity jest dla Twojego klienta podmiotem przetwarzającym na podstawie DPA (art. 28 RODO); Twój klient jako administrator decyduje o podstawie prawnej procesu rezerwacji.',
      'Rozmowa, po której powstał zapis wysyłki (zgłoszenie rezerwacji, zgłoszenie wysłane e-mailem albo nieudana lub anulowana próba), nie wygasa automatycznie: jest przechowywana, dopóki firma jej nie usunie. Aby ją usunąć, firma wysyła pisemne polecenie na adres info@webappski.com; w portalu nie ma dziś przycisku usuwania. Prośbę o usunięcie kilku rozmów realizujemy w ciągu 10 dni roboczych. Kopię we własnej skrzynce pocztowej firma usuwa sama.',
    ],
    dpa: { label: 'Przeczytaj DPA (po angielsku)', href: EN.data.dpa.href },
    terms: { label: 'Warunki Typelessity, sekcja 5.3 (po angielsku)', href: EN.data.terms.href },
    privacy: { label: 'Dane i prywatność (po angielsku)', href: EN.data.privacy.href },
  },
  where: {
    h2: 'Kto przetwarza dane i gdzie',
    head: ['Co', 'Kto', 'Gdzie', 'Podstawa przekazania danych'],
    rows: GDPR.where.rows.map((row, i) => [WHERE[i][0], row[1], WHERE[i][1], WHERE[i][2]]),
    note: 'Załącznik B (Appendix B) do DPA Typelessity wymienia każdego dostawcę i podaje link do jego umowy powierzenia przetwarzania danych, w której można przeczytać standardowe klauzule umowne. O zmianach informujemy nie później niż 30 dni przed ich wprowadzeniem.',
  },
  limits: {
    h2: 'Czego Typelessity nie robi',
    items: [
      'Gdy zgłoszenie idzie e-mailem, Typelessity nie potwierdza rezerwacji: Twój klient dostaje zgłoszenie rezerwacji i sam potwierdza termin z osobą, która rezerwuje.',
      'Typelessity nie służy do danych o zdrowiu: DPA nie dopuszcza danych szczególnej kategorii w rozumieniu art. 9 RODO. Usługa odrzuca konfigurację, która deklaruje medyczny rodzaj działalności; nie sprawdza każdego pola z osobna.',
      `Typelessity prowadzi każdą rozmowę przez własne konto w ${AI}; nie oferujemy użycia własnego klucza ${AI} ani innego dostawcy AI.`,
      'Nie ma wersji on-premise ani wersji do samodzielnego hostowania (self-hosted).',
      'Standardowe warunki nie zawierają jeszcze umowy SLA o dostępności; będzie ona możliwa, gdy pozwolą na to plany hostingu.',
      `Nie możemy skrócić 30 dni, przez które ${AI} przechowuje treść rozmów.`,
      'Strona musi działać na HTTPS. Przeglądarki udostępniają mikrofon tylko na bezpiecznej stronie, więc na zwykłym HTTP wprowadzanie głosowe nie działa.',
    ],
  },
  remove: {
    h2: 'Jak usunąć Typelessity ze strony',
    lead: 'Konfiguracja strony jest w portalu, a kod na samej stronie to tylko te dwie linijki. Usuń je, a czat zniknie ze strony.',
    snippetAria: 'Kod osadzenia, przewija się w bok',
    snippet: EN.remove.snippet,
    portal: 'W portalu Webappski przycisk „Odłącz stronę” (w angielskiej wersji portalu „Disconnect site”) odłącza adres strony od konta. Kodu ze strony nie usuwa, a ustawienia i klucz pozostają bez zmian.',
    data: 'Co dzieje się z zapisanymi zgłoszeniami rezerwacji, opisujemy wyżej, w części o danych.',
    install: { label: 'Jak zainstalować (po angielsku)', href: EN.remove.install.href },
    agents: { label: 'Formaty JSON dla programistów i agentów AI (po angielsku)', href: EN.remove.agents.href },
  },
  cta: {
    title: 'Pierwszą stronę klienta zacznij od planu Free Pilot',
    primary: 'Wypróbuj Free Pilot',
    secondary: 'Napisz do nas',
    mailto: 'mailto:info@webappski.com?subject=Typelessity%20dla%20strony%20klienta',
  },
};
