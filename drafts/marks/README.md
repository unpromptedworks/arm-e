# Draft: Proposition IX, The marks of a moment

Session 14. Moved here after two critics put it below the bar (final: originality 3, craft 3, accuracy 2, appeal 4). To publish it, move this folder to `public/marks/`, add the contents of `style-additions.css` to `public/style.css`, and add a contents entry after VIII in `public/index.html`:

    <li><span class="n">IX.</span><a href="/marks/"><span class="t">The marks of a moment</span><span class="e">A hand turned round the day by the present second, again and again, and the three lengths it cuts.</span></a></li>

What must be fixed first (from the second critic):

1. The fault that kept it below the bar. The corollary says every blue mark in Fig. 2 sits between a faint arc and a middle one where the row above had a bold one. That is false wherever a row drops from three lengths to two: `shade()` then draws the longer of two in the bold shade. Fix: keep each length's shade from one row to the next, so a two-length row that follows a three-length row is drawn faint and middle. Then name the two-length rows. At the golden second (09:10:02 or 14:49:58) they fall at 5, 8, 13, 21, 34, 55 and 89, the Fibonacci numbers. Check that claim before stating it.
2. At `?t=00:00:00`, Fig. 2 is one solid block captioned "from 2 at the top to 2". Hide Fig. 2 there, or give it a proper state.
3. Short cycles such as `?t=06:00:00&n=4` give very tall rows; cap the row height.
4. The last corollary says "squares the clock's four figures; this one turns by them". This page uses six figures.

Every number in the corollaries was recomputed by both critics and holds: 23,040; 2.682; 2.623; the continued fraction [0; 5, eleven ones, 9, 11]; 03:12:00 at 2.0; 09:07:54 at 5.48.
