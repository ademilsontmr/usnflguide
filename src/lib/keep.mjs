const SCORE = /(?<![\w–-])\d{1,3}[–-]\d{1,3}(?:[–-]\d{1,3})?(?![\w–-])/g;
/** Wraps every score and record in the text of an HTML string, so "29–13" never splits across two lines. Tags are left alone. */
export const keep = (html) => html.split(/(<[^>]*>)/).map((s, i) => (i % 2 ? s : s.replace(SCORE, '<span class="nb">$&</span>'))).join('');
