// OWNER: Person 3 (content) may restyle it; Person 5 wires it.
// The exhibit information panel. Always shows the source; marks scenarios clearly.
const CATEGORY_LABEL = { science: 'SCIENCE', space: 'SPACE', health: 'HEALTH', environment: 'ENVIRONMENT', technology: 'TECHNOLOGY', history: 'HISTORY', economy: 'ECONOMY', cinema: 'CINEMA', music: 'MUSIC', gaming: 'GAMING', sports: 'SPORTS' };

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function mountExhibitPanel({ root, exhibit, era }) {
  const scenario = !exhibit.historical;
  root.innerHTML = `
    <article class="exhibit">
      <p class="tags"><span class="tag">${CATEGORY_LABEL[exhibit.category] || esc(exhibit.category)}</span>
        <span class="tag ${scenario ? 'warn' : 'ok'}">${scenario ? 'SCENARIO · imagined, not fact' : 'VERIFIED HISTORY'}</span></p>
      <p class="year">${esc(exhibit.year)} · ${esc(era.label)}</p>
      <h3>${esc(exhibit.title)}</h3>
      <p class="lede">${esc(exhibit.short)}</p>
      <p>${esc(exhibit.description)}</p>
      ${exhibit.source ? `<p class="source">Source: <a href="${esc(exhibit.source)}" target="_blank" rel="noopener noreferrer">${esc(new URL(exhibit.source).hostname)}</a></p>` : ''}
    </article>`;
}
