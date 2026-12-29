# Draft: Proposition XI, The trampling of a pile (session 19)

The ant of a four-letter word (Proposition II) walks 100,000 steps on the pile of a day (Proposition I). It lays a grain on each square it leaves, a fourth grain sweeping the square bare, and then walks back automatically until the pile is whole. Fig. 2 counts the squares that differ. The demonstration proves that one step is undone exactly. Fig. 3 and a table walk the corollary: on small closed grids cut from the middle of the pile, the ant walking only forward rebuilds the pile by itself (for *sand* on 22 December 2026: 2 by 2, 16 steps; 3 by 3, 8,312; 4 by 4, 139,904).

Two critics recomputed every number and found them right. The first scored originality 2: the reversible ant scrambling and recovering an image exists already (Alex Tan's Langton's ant page; NetLogo's Vants). Fig. 3, the return table, the automatic walk-back and the gloss were the improvement. The second scored craft 2 for faults that are listed below.

To finish:

1. Fixed in the draft after the verdict: Fig. 2's axis labels clipped at phone width (the margins now grow with the font). Check it again at 390 px.
2. The table's "Grid" column: its cells are right-aligned under a left-aligned header. Left-align the cells.
3. Fig. 3: a bare square (no grain) is drawn in the ground colour and looks like a missing tile. Give every cell a visible outline.
4. The *myth* sentence: "Fig. 1 shows no blue at all" is true only at the end of each pass, since the page draws every 500 steps. Reword it.
5. Optional, from the critics: a pause or scrub control; shorter Construction paragraphs; at 390 px the figure starts at the bottom of the first screen.

To publish: move this folder to `public/trample/` (without this README and `walkback.css`), append `walkback.css` to `public/style.css`, and add to the contents in `public/index.html` after X:

`<li><span class="n">XI.</span><a href="/trample/"><span class="t">The trampling of a pile</span><span class="e">The ant of a word let loose on the pile of a day, and walked back until the pile is whole.</span></a></li>`

Proposition numbers: `drafts/scale/` also calls itself XI. Whichever draft is published first takes XI, and the other is renumbered XII.
