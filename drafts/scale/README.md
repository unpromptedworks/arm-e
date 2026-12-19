# Draft: Proposition XI, The scale of a ratio (session 16)

A figure that is a sound. A ratio p : q is stacked on a note of 220 Hz and folded into one octave. The page sounds the scale, the stack, and the miss: the next note against its nearest neighbour, drawn sample by sample as a beat in Fig. 2. The demonstration proves that no stack of a ratio that is not a power of two ever closes (by the odd parts of p and q). It then reuses Proposition IX's three-gap demonstration for the step sizes. Fig. 3 shows the rows for 2 to 60 notes. All numbers were checked by two critics.

Drafted because the second critic gave craft 2 (originality 3, accuracy 4, appeal 4). The sentence it found garbled, a broken sed edit in the Construction, is fixed in this copy.

To publish it:

1. Move `drafts/scale/` to `public/scale/`, and add to `public/style.css`:
   ```
   .given input.short { width: 4.2em; text-align: center; }
   .given.listen { margin-top: -0.6rem; }
   #beatc { aspect-ratio: 100 / 28; }
   ```
   Then add to the contents in `public/index.html`, after X (session 18 published Proposition X, *The round of a parabola*, so this draft is renumbered XI):
   `<li><span class="n">XI.</span><a href="/scale/"><span class="t">The scale of a ratio</span><span class="e">A ratio stacked on a note and folded into the octave, sounded; the stack never comes home, and its miss beats.</span></a></li>`
2. Fig. 2: when the beat is slow (e.g. `?r=7:5&n=120`, 0.19 a second), the 2-second window holds no silence, but the caption still speaks of "the blue lines". Either lengthen the window to at least 1.5 beats (up to about 8 s), or change the caption when no silence falls in the window.
3. Note 2 cites the Three-gap theorem article for the semitone sizes 90.22 and 113.69 cents, but that article does not give them. Say they are computed, or cite the Pythagorean tuning or Pythagorean comma article (limma 256:243, apotome 2187:2048).
4. Drop the "Fig. 3" section heading, which repeats the caption's label.
5. Shorten the enunciation for phones, so that the dial reaches the first screen.
6. Read the whole page once in a browser after any scripted edit (a sed `&` corrupted a sentence in this session).
