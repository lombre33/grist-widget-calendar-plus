// Les tâches dans la description d'un événement (idée d'Antoine du 02/12/2026) : dans la colonne reliée au rôle Description, une ligne « - [ ] Réserver la salle » est une tâche à
// faire, « - [x] … » une tâche faite (la forme des listes de tâches en Markdown, que Grist garde telle quelle). La fiche les montre en cases à cocher ; cocher réécrit la seule
// marque de cette ligne, le reste du texte ne bouge pas. Pur : aucun Grist, aucun DOM.

// Une puce facultative (« - », « * », « + » ou « 1. »), puis [ ], [x] ou [X], puis le texte de la tâche.
const TASK = /^(\s*(?:[-*+]|\d+[.)])?\s*)\[( |x|X)\](\s?)(.*)$/;

const linesOf = text => (typeof text === 'string' && text ? text.split('\n') : []);
const bare = line => line.replace(/\r$/, '');

// { items, total, done } : items, dans l'ordre du texte, { kind: 'task', line, done, text } ou { kind: 'text', line, text } (les lignes vides sont sautées, leurs numéros gardés).
export function readChecklist(text) {
  const items = [];
  let total = 0;
  let done = 0;
  linesOf(text).forEach((raw, line) => {
    const plain = bare(raw);
    const m = TASK.exec(plain);
    if (m) {
      const checked = m[2] !== ' ';
      items.push({ kind: 'task', line, done: checked, text: m[4].trim() });
      total += 1;
      if (checked) done += 1;
    } else if (plain.trim()) items.push({ kind: 'text', line, text: plain.trim() });
  });
  return { items, total, done };
}

// Le texte après avoir coché (`done` vrai) ou décoché la tâche de la ligne `line` ; undefined quand elle y est déjà ; une erreur quand cette ligne n'est plus une tâche (le texte
// a changé dans Grist depuis que la fiche s'est ouverte : rien n'est écrit au hasard).
export function withTask(text, line, done) {
  const lines = linesOf(text);
  const plain = Number.isInteger(line) && line >= 0 && line < lines.length ? bare(lines[line]) : null;
  const m = plain === null ? null : TASK.exec(plain);
  if (!m) throw new Error('écriture refusée : ligne changée');
  if ((m[2] !== ' ') === Boolean(done)) return undefined;
  const at = m[1].length + 1;
  lines[line] = `${lines[line].slice(0, at)}${done ? 'x' : ' '}${lines[line].slice(at + 1)}`;
  return lines.join('\n');
}
