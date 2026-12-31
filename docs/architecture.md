# Architecture

From the outside to the inside, in the levels of the [C4 model](https://c4model.com). A change that makes one of these
diagrams wrong also changes the diagram, in the same pull request. The other services are in
[ARTA.Gestao.Sys](https://github.com/ArielMAJ/ARTA.Gestao.Sys/blob/main/docs/architecture.md).

## 1. Components

```mermaid
flowchart TD
    pages["app<br/><i>one file for each address</i>"] --> components["components<br/><i>forms, bill, drafts, navigation</i>"]
    components --> ui["components/ui, motion<br/><i>what every page is made of</i>"]
    components --> data["lib/data<br/><i>what is asked of the API, and kept (React Query)</i>"]
    data --> company["lib/company<br/><i>which company is open, and what this person can do</i>"]
    company --> session["lib/session<br/><i>the login</i>"]
    session --> api["lib/api"] --> server["ARTA.Gestao.API"]
    ui --> theme["lib/theme, lib/colors<br/><i>the color of the company, light and dark</i>"]
    components --> i18n["i18n"]
```

Nothing that is hidden here is protected by that: the API checks everything again.

What fails after a press, and passing news such as a login that ended, show in a toast (`lib/toasts`, `components/Toasts`)
that leaves by itself. `<Failed error={...} />` does it for a mutation. What people need in order to go on stays in the page,
in a `Notice`: a page that didn't load, a link that doesn't work, or what to fix.

**Most people use it on a phone, with one hand.** What each page is for (`main` of `Screen`) floats by the thumb, `SaveBar`
follows a form to its end with the total beside the button, and a `Sheet` only uses what the keyboard and the bars of the
browser leave to see (`lib/visible-area`). The star in the middle of the bar opens the assistant from any page, and
holding it already records (`talk` in `components/Add`). Someone speaks, takes a picture or writes, and it finds out if
it is a service, an expense, a question or something to register. Who doesn't have the assistant has a "+" in its place,
with a service and an expense to fill in.

**A `Sheet` is dragged by almost any part of it** (`lib/drag-anywhere`): up to take almost the whole page, and down to go
back to its size or to close. A list inside scrolls first, and only moves the sheet from its beginning.

**The message goes up with the keyboard in one movement** (`lib/typing`). An iPhone moves the whole page by itself when a
field is chosen, so the page only waits. After that it takes the size that is left and undoes what the phone moved, in
the same frame. An Android makes the page smaller by itself, once its keyboard is open (`interactive-widget` in
`public/index.html`). There, everything takes its new place in that moment, and slides to it from where it was.

**On a phone, the pages of the menu are side by side** (`components/Track`): pressing the menu or dragging with a
finger slides from one to the other. Their routes only say which one is open, and `pages/` has what they show. Only the
page that is open, and the one that comes in or goes out, are drawn. Each one keeps its own address and parameters while
it moves (`lib/page`).

**The glass menus** are two others, each one behind its flag. On a phone (`glass-bar`) it is over the pages instead of
under them: `components/GlassBar` has the assistant in a row of its own and the pages under it. A finger along it takes the pages with it:
`lib/bar` is where the bar and `Track` tell each other where they are. It gets small going down a page and comes back going
up (`afterScroll`), and begins small in a page inside of another one, where the buttons of that page are. What floats or sticks
to the end of a page asks `useBarHeight` how much is covered, and the page itself leaves `useBarRoom` at its end. The button of a page, such as "New service", is at the top of it instead of over the bar. While a finger drags the
bar, the pages change place and move in the same frame (`lib/at-once`), and the ones already seen stay drawn. On a computer
(`glass-menu`), `components/GlassMenu` can have only the icons, which is kept in that browser. The icons of both are ours, in
`components/GlassIcons`. Who asks the device for less transparency or less movement gets it. Without its flag, each
menu is as it was, in `Navigation`.

**It can be on the home screen of a phone.** `public/manifest.json` and the links in `public/index.html` have its icon and
its first picture for each phone, which `scripts/icons.mjs` draws. The page goes to the edges of the screen
(`viewport-fit=cover`), so what is by an edge uses the `insets`, and `paintBar` in `lib/theme` gives the color of the bar
with the time. `components/Install` offers it in the menu until it is there: an Android asks by itself
(`lib/install.web.ts`), and an iPhone has to be told where to press. There is no service worker, so without internet it
doesn't open, and a new version is there at once.

Saving something incomplete marks each field with what it needs and moves to the first one (`lib/in-sight`), where also
is what keeps a field above the keyboard. Services and expenses have an address of their own, whose link can be sent to
anyone and only opens for who can see it.

Everything that the AI prepares is a card to confirm (`components/Drafts`), also changes in what exists, with what it was
and what it will be. The ones with many fields are corrected in their own page (`lib/proposed`).

These cards are part of the history of the conversation: what was found can't be closed, and what was saved, deleted or
discarded stays without buttons, says which one it was (`components/EndedMark`) and shows what was really saved
(`lib/ended`). What an integration prepares about who has access is confirmed in `app/(app)/confirm`, whose link it gives
to the person.

Only the way to the assistant has the colors of `components/AiButton`. Inside of a conversation nothing competes with what
was said and with what is to be confirmed.

**What is done with something is always shown by `components/Actions`**: in a card, a sheet or a page, at most one button
is filled, and the others are words in the same line. The quietest one gives up (`tone="muted"`). They look small, and all
of the room that a finger needs around them can be pressed. Wide buttons are only for forms with a single thing to do, as
in the login. A button with only an icon has no box around it.

**Every conversation is made of the same parts**, in the assistant, beside a page and in the support:

| Part                    | What it is                                                                                                                                                                                                                                                                               |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `components/Bubble`     | a message, with its time. The ones of the person are at the right, in the color of the company, and what is answered is at the left. Only the first one of each side has the tail, and `DayChip` says when the day changes. The check says that it arrived, and not that someone read it |
| `components/MessageBox` | where it is written or said, and what was chosen, which waits there until it is sent                                                                                                                                                                                                     |
| `components/Attach`     | the "+", with the camera and the photos. On a computer it opens the files at once                                                                                                                                                                                                        |
| `components/Drafts`     | the cards to confirm, with `Actions`. How each one ended is in its first line                                                                                                                                                                                                            |

**The assistant already knows the page where it is called** (`components/PlaceChat`). Each page says what is open
(`usePlace`, through `components/AdjustWithAi`), and the star opens a conversation over it, or beside it on a big screen.
Its opening is written by the app (`components/Began`): where the person is, and two ways to
begin. A conversation stays about the thing where it began, in the server too, and is only kept after the first
message. In what is being filled in, what is prepared goes to the form, which is where it is reviewed and saved. Every
place, with its suggestions, is in `lib/ai-places` and in the texts under `place`.

An answer goes on while the person uses other pages, or closes the app (`lib/chats`).

How much of the AI was used is in `app/(app)/usage`. Beside a conversation it is only said from 80% of a limit
(`CreditsEnd`, in `components/Credits`), and how to go on once it ends.

What is deleted goes at once and can be undone in the toast, or for 30 days in its own page (`app/(app)/deleted`). The status of a service changes on the screen before the answer, and one change goes after the other, so it
never comes back by itself.

**Plans** (behind the flag `plans`). `app/(app)/plans` shows them, `plan` what the company has and how much of it is used,
`credits` sells credits and `referrals` has the link of who recommends the app. The numbers always come from the server,
and `lib/plans` only says what they mean. A payment is made in the page of the gateway, which comes back to `plan?paid=yes`,
and it asks until the server knows. When the server refuses something with `PLAN_LIMIT`, wherever it was, the session
tells `lib/plan-limit`, and `components/LimitSheet` opens over the page with what to do. Nothing that was written is lost.
The code of a link of recommendation (`/i/CODE`) is kept in the device until a company is registered.

**One free company for each person.** The server says in `/me` what can still be created for free (`free_kinds`) and, of
each company, its `plan_state`. One that is `unpaid` only has its plans (`components/ChoosePlan`), without a menu, until
the payment comes back to `plan?paid=new` or it is discarded. One that `ended` is only to look: `components/EndedPlan` says
so at the beginning, and `components/Add` says it before anything new is written.

**Long lists have no end to wait for** (`components/LongList`). They come in pages, and the next one is asked for three
screens before the end (`lib/in-view`). Only what is close to the screen is drawn, a few items at a time, and the rest
keeps its height. If a page doesn't come, there is a button to try again. Who opens something in a list and comes back
finds the same place and filters (`lib/kept-list`). A list like this is the last thing in its page, or nobody would reach
what is below. The payers come all at once, as every form needs them, and are drawn in the same way.

## 2. A service from a photo

```mermaid
sequenceDiagram
    participant P as Person
    participant A as App
    participant S as API
    P->>A: Photo, audio or text
    A->>A: Makes the photo smaller
    A->>S: POST /chats/{id}/messages
    S-->>A: Drafts, and what to look at in each one
    P->>A: Corrects, leaves out or saves
    A->>S: POST /services, with the draft that it came from
    Note over S: Compares both, to know<br/>how well the AI reads
```

"My company" isn't only a menu: each part says what it has now. On a computer it is a panel
(`components/CompanyPanel`), with what is done the most one press away. On a phone it is a short list
(`components/CompanyAreas`), the same one of the menu. `lib/places` says which parts each person can open, and nothing is
asked of the server about the others. One that couldn't be loaded says it in its place, and the others are still there.

## 3. Forms of the company

`FieldInput` draws any field of any form, and `priceOf` does its price, so a company that adds a field sees it in the
page of the service, in the list and in the prices of who pays, without a new version of the app. `FormEditor` changes
them, and shows the price with numbers to try before saving.

## 4. Login and pages

```mermaid
flowchart TD
    open(["Any address"]) --> logged{"Logged in?"}
    logged -->|no| login["Login, and then back to this address"]
    logged -->|yes| confirmed{"Has to confirm the email?"}
    confirmed -->|yes| confirm["Confirm"]
    confirmed -->|no| has{"Is in a company?"}
    has -->|no| first["An invitation, or a new company"]
    has -->|yes| page["The page"]
```

Continuing with Google, Apple, GitHub or ARTA opens the same account of here. `/auth/methods` says which ones are on. It also says who can create an account now, so the page hides the registration, or explains why it is restricted or full. All of them go through
ARTA and come back to the same page, so this app never talks to Google, Apple or GitHub. `lib/arta.web.ts` keeps
`state` and the PKCE verifier in the tab, goes to ARTA, and `/login/arta` sends what comes back to the API. If there is
already an account with that email, `components/auth/ProveIt` asks once to show that it is theirs, with its password, a code
sent to its email or another login that already opens it, and then both are connected. It isn't offered in a frame
of another site, where the page of ARTA doesn't open, or in the phone apps yet.

On the web the token is in `localStorage`, and in the phone in its secure storage. The Content Security Policy only lets
the scripts of the build run, and only lets them talk to the API.

**Support can open the app as a user**, from the backoffice, in a tab of its own (`app/visit.tsx`). The code comes after the
`#` and is changed for a login that only stays in that tab (`sessionStorage`), so it never touches the one of who uses the
browser. When it ends, the tab says so and doesn't fall into the other login. `components/VisitBar` is over every page, with
who the user is, what can be done and how long is left. The buttons stay, because it shows what the user sees, and the API
refuses what the visit can't do. In the history of the company it is "ARTA support, on behalf of" the user.

**Where the account is open** is in `app/(app)/devices.tsx`, from "My account", behind the flag `devices`. ARTA.SSO keeps the
list with the logins themselves: the device, an approximate place and the last use. From there the person ends one, the
others or all of them. Who opens the app as a user doesn't have it.

**A face, a finger or the code of a device** instead of a password (passkeys) is behind the flag `passkeys`. `lib/device-key.web.ts`
is the only place that talks with the browser, which opens its own window: this app never draws a QR code or sees a face.
`lib/passkeys.ts` asks the API what to sign and sends the answer, and ARTA.SSO checks it.

- **The login page** doesn't know who is there. `/auth/methods` says if everyone has it or only some people. With some, the
  button is only where the last person who logged in has it, which is kept in that browser.
- **`PasskeyOffer`** asks once in each browser for each account, right after a login, and only if the device has its own way
  of knowing who is there.
- **`app/(app)/passkeys.tsx`**, from "My account", has the list, to add and to remove. Which one is of this browser is only
  known by the browser.
- **`ConfirmIt`** shows when the server says `CONFIRM_FIRST`: the login isn't of the last 10 minutes, and what comes next would
  take the account from its owner. Adding a passkey and `ChangePassword` need it. With the flag off, the password is changed
  by an email, as before.

It isn't offered in a frame of another site, or in the phone apps yet. A passkey belongs to the address of the site: in
another domain, each person has to turn it on again.

Who takes care of the platform has nothing here: it is all in ARTA.Backoffice.

## 5. Asking for help

`lib/trail` keeps, only in the memory of the page, the last pages, requests and errors: no answers, nothing that was
written, no emails and no codes. They go with a ticket, which the form says, and are forgotten when another person enters.
The tickets are asked to the API of this app, as everything else. `SolvedNotice` shows over the first page when one was
solved, until the person says if it works.

## 6. From a change to production

```mermaid
flowchart LR
    branch["Branch"] -->|"pull request: tests,<br/>whole system, security"| dev
    dev -->|"release/x.y.z"| main
    main --> vercel["Vercel"]
    main --> tag["Tag and GitHub release"]
```
