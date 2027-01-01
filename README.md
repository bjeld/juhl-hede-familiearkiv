# Familien Juhl Hedes arkiv

Et interaktivt familiearkiv med stamtræ, familievisning, tidslinje, kilder og en filmisk afspilning af historien.

> **Første version af familiens data er lagt ind.** Undersøgelsen er i gang, og nulevende og muligvis nulevende vises ikke.

## Kom i gang

```bash
npm ci
npm run dev
```

## Læg familiens data ind

1. Læg filen i `incoming/family.json` og billederne i `incoming/images/`. Git ignorerer mappen `incoming/`, fordi rå data kan indeholde nulevende personer.
2. Kontrollér filen uden at gemme noget:

   ```bash
   npm run import -- incoming/family.json --check
   ```

3. Gem data i arkivet:

   ```bash
   npm run import -- incoming/family.json
   ```

4. Kør `npm test` og se siden igennem med `npm run dev`.

Importen skriver `src/data/family.json` og kopierer billederne til `public/images/`. Portrætter med afklaret brugsret står i `scripts/portraits.json` og følger med ved hver import. Nyere stedfotos (`placeImages`) kan også ligge i `incoming/manifest.json`; den bruges, når datafilen ikke selv har feltet. Ret altid i den oprindelige fil og importér igen. Er der fejl, bliver intet gemt.

Trælayout, generationsnavne, tidslinje og film beregnes ud fra data. Der skal ikke rettes i koden.

## Nulevende personer

Importen fjerner alle med `living: "yes"` eller `"possibly"` samt deres begivenheder, relationer, portrætter og de kilder, der kun vedrører dem. Mangler `living`, regnes en person som muligvis nulevende, medmindre der er et dødsfald eller en fødsel for mindst 110 år siden.

Har familien bekræftet, at en person er død, skrives personens id i `scripts/confirmed-deceased.json`. Så vises personen, også selvom en ny datafil stadig siger `"possibly"`.

Er udgangspersonen nulevende, bliver vedkommende og de nulevende aner til kort, hvor der kun står "Nulevende" eller "Muligvis nulevende". Så hænger træet stadig sammen, og siden åbner på den nærmeste ane med navn.

Importen fjerner også sætninger, noter, kilder og åbne spørgsmål, der nævner en udeladt person ved fulde navn eller fornavn, og giver ID'er med sådanne fornavne neutrale navne. Felter uden for formatet tages ikke med. Alt udeladt vises i importens rapport. Nævnes en nulevende i en anden titel, eller står der en e-mailadresse eller et telefonnummer, stopper importen.

**Importen kan ikke genkende fornavne, som en afdød også har, omskrivninger eller personer på billeder. Læs derfor teksterne og se billederne igennem, før noget deles.**

## Dataformat

Se et komplet eksempel i [`examples/family.example.json`](examples/family.example.json) og alle felter i [`src/data/types.ts`](src/data/types.ts).

```jsonc
{
  "meta": {
    "familyName": "Juhl Hede",
    "siteTitle": "Familien Juhl Hedes arkiv",
    "subtitle": null,                 // valgfri
    "language": "da",
    "rootPersonId": "fornavn-efternavn-1900",
    "caveat": null                    // valgfrit forbehold øverst på siden
  },
  "people": [{
    "id": "fornavn-efternavn-1900", "name": "Fornavn Efternavn", "fullName": "Fornavn Mellemnavn Efternavn",
    "sex": "M",                       // M, F eller U
    "living": "no",                   // no, possibly eller yes
    "sideBranch": false, "epithet": "smeden", "summary": "…",
    "variants":    [{ "value": "Anden stavemåde", "status": "kirkebog", "citations": [{ "sourceId": "k1" }] }],
    "occupations": [{ "value": "Smed", "status": "folketaelling", "citations": [{ "sourceId": "k1" }] }],
    "residences":  [{ "value": { "place": "Sted", "period": "1901" }, "status": "folketaelling", "citations": [{ "sourceId": "k1" }] }],
    "uncertainties": ["…"], "portraitId": "portraet-1"
  }],
  "events": [{
    "id": "e1", "type": "fødsel", "personIds": ["fornavn-efternavn-1900"],
    "date": { "precision": "exact", "year": 1900, "month": 2, "day": 11 },
    "place": "Sted", "title": "Født i Sted", "description": "…", "status": "kirkebog",
    "citations": [{ "sourceId": "k1", "locator": "opslag 12, nr. 3" }], "familyTimeline": true
  }],
  "unions": [{ "id": "u1", "partners": ["a", "b"], "kind": "ægteskab", "marriageEventId": "e2", "order": 1, "orderFor": "a", "status": "kirkebog", "citations": [{ "sourceId": "k1" }] }],
  "parentChild": [{ "id": "pc1", "parentId": "a", "childId": "c", "role": "far", "unionId": "u1", "status": "kirkebog", "citations": [{ "sourceId": "k1" }] }],
  "sources": [{ "id": "k1", "title": "Kirkebog, sogn, år", "url": "https://…", "repository": "Rigsarkivet", "kind": "kirkebog" }],
  "portraits": [{ "id": "portraet-1", "personId": "a", "file": "images/a.jpg", "caption": "…", "date": { "precision": "about", "year": 1920 }, "photographer": null, "archive": "…", "archiveRef": "…", "sourcePageUrl": "https://…", "imageUrl": "https://…", "credit": "…", "identification": "Sådan ved vi, hvem det er", "rightsNote": "…" }],
  "placeImages": [{ "id": "sted-1", "file": "images/kirke.jpg", "title": "Sogn Kirke", "place": "Sogn Kirke", "photoDate": "2006-11-30", "credit": "Fotograf", "sourcePageUrl": "https://…", "license": "CC BY-SA 2.5", "licenseUrl": "https://…", "changes": "Ingen", "note": "…", "eventIds": ["e1"] }],
  "openQuestions":      [{ "id": "q1", "question": "…", "context": "…", "personIds": ["a"], "citations": [] }],
  "researchLeads":      [{ "id": "l1", "kind": "arkivspor", "title": "…", "body": ["…"], "personIds": ["a"], "citations": [] }],
  "corrections":        [{ "id": "c1", "personId": "a", "wrong": "…", "right": "…", "basis": "…", "citations": [] }],
  "rejectedConfusions": [{ "id": "r1", "title": "…", "summary": "…", "whyRejected": ["…"], "relatedPersonId": "a", "people": [{ "id": "rp1", "name": "…", "role": "…" }], "caveat": "…", "citations": [] }]
}
```

`meta`, `people`, `events`, `unions`, `parentChild` og `sources` er påkrævet. Resten kan udelades.

| Felt | Tilladte værdier |
| --- | --- |
| `status` | `kirkebog`, `kommunalt`, `folketaelling`, `fagbiografi`, `vejviser`, `trykt`, `arkivkatalog`, `familieoplysning`, `sandsynlig`, `uafklaret`, `afvist` |
| `date.precision` | `exact`, `year`, `about`, `before`, `between` (med `toYear`), `unknown` |
| `events.type` | `fødsel`, `dåb`, `konfirmation`, `navneændring`, `vielse`, `død`, `begravelse`, `uddannelse`, `erhverv`, `bopæl`, `flytning`, `registrering`, `fotografi`, `omtale` |
| `unions.kind` | `ægteskab`, `forældrepar`, `partner/ægtefælle` |
| `sources.kind` | `kirkebog`, `kommunalt register`, `fagbiografi`, `årbog`, `vejviser`, `trykt slægtshistorie`, `arkivregistrering`, `lokalhistorie`, `privat slægtstræ`, `folketælling`, `militært register`, `billede`, `faglitteratur`, `navneopslag`, `privat familiearkiv`, `avisindeks`, `dødsannonce`, `mindeside`, `skoleberetning`, `fotoregistrering`, `familieoplysning`, `brugeroplysning`, `navneliste`, `katalog`, `arkivoversigt`, `arkivsøgning`, `søgning`, `vejledning` |
| `researchLeads.kind` | `arkivspor`, `registerspor`, `negativt fund`, `adgangsproblem`, `misvisende fund`, `trukket tilbage`, `kildespor`, `søgespor`, `avisindeks`, `adgang og afgrænsning`, `afklaret` |

### Regler for den, der samler data

- Hver oplysning skal have mindst én kilde. Gæt aldrig; skriv i stedet et åbent spørgsmål.
- Id'er er faste, med små bogstaver og bindestreger.
- Hovedpersonen står først i `personIds`. Ved vielser står parret først.
- Slå aldrig to personer sammen alene på grund af samme navn.
- Skriv ingen nuværende adresser, kontaktoplysninger eller andre oplysninger om nulevende.
- Portrætter skal være identificerede historiske fotografier med kendte vilkår. Stedfotos må være nyere, men må ikke vise personer og skal have fotograf, kilde og licens. Ingen AI-genererede portrætter.

## Udgivelse

Siden udgives ikke automatisk. Workflowet "Deploy til GitHub Pages" startes manuelt og kræver, at Pages er slået til for repoet. En udgivet side kan ses af alle, der har linket, medmindre adgangen er begrænset. `noindex` beder kun søgemaskiner om at holde sig væk.
