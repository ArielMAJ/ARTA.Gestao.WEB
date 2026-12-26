# ARTA.Gestao.WEB

The app of ARTA Gestão de Empresas: services and expenses of small companies, with forms and prices that each one chooses.
It is made with React Native (Expo), and works in browsers, Android and iOS with the same code.

Inside, people are in their company: its name and its color are the ones that show. The system is only in "About".

How the parts fit together: [docs/architecture.md](docs/architecture.md). It needs
[ARTA.Gestao.API](https://github.com/ArielMAJ/ARTA.Gestao.API).

## Start

The whole system starts with one command in [ARTA.Gestao.Sys](https://github.com/ArielMAJ/ARTA.Gestao.Sys). Begin there.

To change the app, with that running:

```bash
npm install
npm run web          # in the browser
npm run android      # or npm run ios
npm run typecheck && npm test && npm run format
```

On a phone, `localhost` is the phone itself: put the address of your computer in `EXPO_PUBLIC_API_URL` (see
[.env.example](.env.example)). It is the only setting, and it becomes part of the built files.

## Good to know

- **Languages:** English, Portuguese and Spanish, chosen by the device. The texts are in `src/i18n/locales`, and the tests
  find the ones that are missing. What a company writes in its forms isn't translated.
- **Colors:** each company chooses one of sixteen. `tests/colors.test.ts` checks that everything can be read with each one,
  in the light and in the dark.
- **Prices:** `src/lib/price.ts` shows the total while someone writes. The one that counts is the one of the API.
- **Nothing is lost:** what is being written stays in the browser until it is saved.
- **Photos** get smaller in the device before they are sent, and recordings become WAV, which every model can hear.

## Releases

Branches go to `dev`, and `release/x.y.z` goes from `dev` to `main`, which is production, on Vercel. The version is in
`package.json` and `app.json`. The API goes first when both change.
