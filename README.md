# Inception

Een filmposter waar je in kunt vallen.

## Twee versies

- **2024** staat in de root: de geanimeerde CSS-poster, zoals toen, alleen met de namen juist gespeld. Er staat nu een knop bij met een kleine tol: klik erop en je valt in slaap. Op een telefoon staat de poster tegen de bovenrand, met de knop eronder.
- **2026** staat in `remastered/`. Die opent als dezelfde platte poster en wordt 3D zodra je scrolt.

## Drie schetsen, drie dromen

De drie ontwerpen uit het ontwerpdossier (pdf) zijn nu lagen onder elkaar:

1. **De val** (ontwerp 3): je kijkt langs hem naar beneden. Sleep om de stad te buigen.
2. **De gang** (ontwerp 1): via de P van de titel. Sleep om de gang te draaien.
3. **De tol** (ontwerp 2): hij lijkt te vallen, maar blijft draaien. Je droomt dus nog.

*Wake up* brengt je vanuit elke laag terug naar de poster van 2024.

## Lokaal draaien

Geen build nodig. Start een server in deze map, bijvoorbeeld `npx http-server`, en open de pagina.

## Onderdelen

`shapes.js` bevat de vormen uit de originele SVG, `solids.js` maakt ze 3D, `ink.js` drukt alles in de kleuren van de poster, `dreams.js` zijn de drie lagen, `sound.js` maakt het geluid. `vendor/three.js` is three.js 0.188 (MIT), alleen de gebruikte delen. Lettertypes: Montserrat en Bebas Neue (OFL).
