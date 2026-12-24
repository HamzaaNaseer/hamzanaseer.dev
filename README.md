# hamzanaseer.dev

A static site: plain HTML, CSS and JavaScript. There is no build step and nothing to install.
The desert, the water and the sea are drawn live with WebGL2, without libraries, models or videos.

## Put it online

`main` is the live site, and Vercel deploys it. Changes go in through a pull request only: a direct push or force push to `main` is undone by `.github/workflows/guard-main.yml`, which also opens an issue.

## Change something

| What | Where |
| --- | --- |
| Any text or link | `index.html` |
| The CV | replace `Hamza_Naseer_CV.pdf`, keep the same file name |
| Phone number | search `966599428326` and `+966 59 942 8326` in `index.html` and `js/main.js` |
| A project's diagram | `js/systems.js`: pools are `nodes`, channels are `edges` |
| Colours and type | top of `style.css` |

## Greet a company by name

Add `?for=` and the company name to the link you send:

    https://hamzanaseer.dev/?for=Elm
    https://hamzanaseer.dev/?for=Red%20Sea%20Global

The company's name is written in the sand first, then the wind turns it into HAMZA NASEER. Arabic names work too.

## How it is put together

| File | Job |
| --- | --- |
| `js/main.js` | turns the scroll position into a scene: camera, light, water level, words |
| `js/world.js` | the WebGL2 engine: height maps, shadows, water, render passes |
| `js/glsl.js` | all shaders |
| `js/systems.js` | the five projects as channels and pools |
| `js/fish.js` | the school of fish |

It lowers its own resolution on slow devices, respects "reduce motion", and falls back to still
pictures when WebGL2 is missing (try `?flat`).
