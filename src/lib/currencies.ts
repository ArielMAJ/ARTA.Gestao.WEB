/** The same ones of the API */
export const CURRENCIES = [
  "BRL",
  "ARS",
  "BOB",
  "CLP",
  "COP",
  "MXN",
  "PEN",
  "PYG",
  "UYU",
  "USD",
  "CAD",
  "EUR",
  "GBP",
  "AOA",
  "MZN",
] as const;
export type Currency = (typeof CURRENCIES)[number];

/** By the time zone, which says where the device is without asking for anything */
const PLACES: [RegExp, Currency][] = [
  [/^America\/(Argentina\/|Buenos_Aires)/, "ARS"],
  [/^America\/La_Paz$/, "BOB"],
  [/^(America\/(Santiago|Punta_Arenas)|Pacific\/Easter)$/, "CLP"],
  [/^America\/Bogota$/, "COP"],
  [
    /^America\/(Mexico_City|Monterrey|Tijuana|Cancun|Merida|Chihuahua|Hermosillo|Mazatlan)$/,
    "MXN",
  ],
  [/^America\/Lima$/, "PEN"],
  [/^America\/Asuncion$/, "PYG"],
  [/^America\/Montevideo$/, "UYU"],
  [
    /^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Detroit|Anchorage)|Pacific\/Honolulu)$/,
    "USD",
  ],
  [/^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax)$/, "CAD"],
  [
    /^Europe\/(Lisbon|Madrid|Paris|Berlin|Rome|Amsterdam|Brussels|Dublin|Vienna|Athens|Helsinki)$/,
    "EUR",
  ],
  [/^Atlantic\/(Madeira|Azores|Canary)$/, "EUR"],
  [/^Europe\/London$/, "GBP"],
  [/^Africa\/Luanda$/, "AOA"],
  [/^Africa\/Maputo$/, "MZN"],
];

/** Reais when it isn't sure. */
export const detectCurrency = (
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ""
): Currency => PLACES.find(([place]) => place.test(timeZone))?.[1] ?? "BRL";
