/**
 * Daftar ikon lencana forum (Font Awesome 6 solid). Yang disimpan ke database hanya kunci (mis. 'medal'),
 * bukan kelas CSS mentah, sehingga input admin tidak bisa menyuntikkan kelas sembarang.
 * Nilai lama berupa emoji tetap diterima sebagai cadangan.
 */
export const FORUM_ICONS = {
  medal: 'fa-medal', trophy: 'fa-trophy', award: 'fa-award', star: 'fa-star', crown: 'fa-crown',
  shield: 'fa-shield-halved', usershield: 'fa-user-shield', gem: 'fa-gem', fire: 'fa-fire', bolt: 'fa-bolt',
  rocket: 'fa-rocket', brain: 'fa-brain', book: 'fa-book-open', graduation: 'fa-graduation-cap',
  certificate: 'fa-certificate', handshake: 'fa-handshake', bullhorn: 'fa-bullhorn', bug: 'fa-bug',
  lightbulb: 'fa-lightbulb', check: 'fa-circle-check', seedling: 'fa-seedling', heart: 'fa-heart',
  users: 'fa-users', comments: 'fa-comments', flag: 'fa-flag', compass: 'fa-compass', thumbtack: 'fa-thumbtack'
};
export const isFormIcon = k => Object.prototype.hasOwnProperty.call(FORUM_ICONS, k);
