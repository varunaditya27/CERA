<div align="center">

# Demo walkthrough

A five-minute path through the app

</div>

## Start

```sh
make up
```

This starts the API on port 8000 and the web app on port 3000, and prints their status. `make down` stops both, `make restart` rebuilds the web app first. Open `http://127.0.0.1:3000`. Setup and the research requirements are in the [setup guide](setup.md). The GPU must have room for the 650-million-parameter language model (about 1.3 GB in half precision).

## Steps

1. **Landing page.** The page scrolls smoothly, the terrain behind it changes as each section arrives, and light sections slide up over the one before. In Pick, switch between standard and conservative ranking. In Watch, drag the slider to drift the results and watch the verdict change. Both demos use made-up numbers and the real rules. The floating navigation bar is the same on every page, Ctrl+K opens a search for pages and saved proteins, and moving between pages plays a short curtain transition.
2. **Open an example.** Press "Open an example protein". The preparing screen shows the real stage for roughly 15 to 20 seconds, then the protein opens on Overview with the next action.
3. **Rounds.** Open the round. The standard and conservative batches are shown side by side with what differs. Press "Reveal results from the file". A new best score raises a notice.
4. **Diagnostics.** Read the verdict, the metrics by round, the guess-against-measured plot and the error distribution. Repeat steps 3 and 4 for another round with "Suggest the next ten".
5. **Explorer.** Switch between the 2D plane and the 3D landscape, search for a variant, click it, and note that the selection is in the URL. "Show in rounds" jumps to that variant's row. The Ask button answers questions about the verdict, the best score or a variant from the recorded numbers.
6. **Your own data.** On Add protein, paste rows from a spreadsheet into the table (or drop a CSV file), fix any marked cells, then type results for some of the ten picks in Rounds. Entered values survive a reload. Results far from the ranges give "Not holding up".
7. **Evidence.** Open the evidence report: one headline result, a one-line list of every result that expands to its metric, sample, baseline, note and record, and what the results do not show.

The goal box on the Add protein form calls Gemini, sends your text to Google and may bill; leave it out of a demo unless you want that.

Proteins are saved under `output/projects/` (ignored by git). The app is single-user and has no login; keep both servers on the loopback address.

## What was checked

`make test` runs the backend tests. With both servers up, `cd web && npm run check:flow` drives the whole workflow in a browser (landing to example, reveal, diagnostics matching the API, drafts across a scoring switch and a reload, partial results, a bad number, a bad file, an unreachable backend and recovery, delete), checks for horizontal overflow at 1024, 1280, 1440, 1920 and 2560 px, and measures largest contentful paint and layout shift. `npm run check:a11y` scans every route and project view with axe-core at desktop and ultrawide width and walks the Tab order of the new-project form. The app is built for desktop screens; phone layouts are not a goal.
