/** The same ones of the API */
export const CURRENCIES: string[] = `
  AED AFN ALL AMD AOA ARS AUD AWG AZN BAM BBD BDT BIF BMD BND BOB BRL BSD BTN BWP
  BYN BZD CAD CDF CHF CLP CNY COP CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR
  FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ILS INR IRR ISK JMD
  JPY KES KGS KHR KMF KRW KYD KZT LAK LBP LKR LRD LSL MAD MDL MGA MKD MMK MNT MOP
  MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD PAB PEN PGK PHP PKR PLN PYG
  QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SYP SZL THB
  TJS TMT TOP TRY TTD TWD TZS UAH UGX USD UYU UZS VES VND VUV WST XAF XCD XOF XPF
  YER ZAR ZMW
`
  .trim()
  .split(/\s+/);

/** By the time zone, which says where the device is without asking for anything */
const PLACES: [RegExp, string][] = [
  [
    /^(Brazil\/|America\/(Sao_Paulo|Bahia|Fortaleza|Recife|Maceio|Belem|Araguaina|Santarem|Manaus|Boa_Vista|Porto_Velho|Cuiaba|Campo_Grande|Rio_Branco|Eirunepe|Noronha)$)/,
    "BRL",
  ],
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

/** Where the time zone isn't one of those: the region of the language of the device */
const REGIONS = new Map(
  `
    AED:AE AFN:AF ALL:AL AMD:AM AOA:AO ARS:AR AUD:AU,KI,NR,TV AWG:AW AZN:AZ BAM:BA
    BBD:BB BDT:BD BIF:BI BMD:BM BND:BN BOB:BO BRL:BR BSD:BS BTN:BT BWP:BW BYN:BY
    BZD:BZ CAD:CA CDF:CD CHF:CH,LI CLP:CL CNY:CN COP:CO CRC:CR CUP:CU CVE:CV
    CZK:CZ DJF:DJ DKK:DK,FO,GL DOP:DO DZD:DZ EGP:EG ERN:ER ETB:ET
    EUR:AD,AT,BE,BG,CY,DE,EE,ES,FI,FR,GF,GP,GR,HR,IE,IT,LT,LU,LV,MC,ME,MQ,MT,NL,PT,RE,SI,SK,SM,VA,XK,YT
    FJD:FJ GBP:GB,GG,IM,JE GEL:GE GHS:GH GIP:GI GMD:GM GNF:GN GTQ:GT GYD:GY
    HKD:HK HNL:HN HTG:HT HUF:HU IDR:ID ILS:IL,PS INR:IN IRR:IR ISK:IS JMD:JM
    JPY:JP KES:KE KGS:KG KHR:KH KMF:KM KRW:KR KYD:KY KZT:KZ LAK:LA LBP:LB LKR:LK
    LRD:LR LSL:LS MAD:MA MDL:MD MGA:MG MKD:MK MMK:MM MNT:MN MOP:MO MRU:MR MUR:MU
    MVR:MV MWK:MW MXN:MX MYR:MY MZN:MZ NAD:NA NGN:NG NIO:NI NOK:NO NPR:NP NZD:NZ
    PAB:PA PEN:PE PGK:PG PHP:PH PKR:PK PLN:PL PYG:PY QAR:QA RON:RO RSD:RS RUB:RU
    RWF:RW SAR:SA SBD:SB SCR:SC SDG:SD SEK:SE SGD:SG SLE:SL SOS:SO SRD:SR SSP:SS
    STN:ST SYP:SY SZL:SZ THB:TH TJS:TJ TMT:TM TOP:TO TRY:TR TTD:TT TWD:TW TZS:TZ
    UAH:UA UGX:UG UYU:UY UZS:UZ VES:VE VND:VN VUV:VU WST:WS XAF:CM,CF,CG,GA,GQ,TD
    XCD:AG,DM,GD,KN,LC,VC XOF:BF,BJ,CI,GW,ML,NE,SN,TG XPF:NC,PF YER:YE ZAR:ZA
    ZMW:ZM
`
    .trim()
    .split(/\s+/)
    .flatMap((one) => {
      const [currency, regions] = one.split(":");
      return regions.split(",").map((region) => [region, currency] as const);
    })
);

/** Dollars when it isn't known. It can always be changed. */
export const detectCurrency = (
  regions: (string | null)[] = [],
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ""
): string =>
  PLACES.find(([place]) => place.test(timeZone))?.[1] ??
  regions.map((region) => REGIONS.get(region ?? "")).find(Boolean) ??
  "USD";
