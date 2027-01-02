/**
 * Daftar ikon lencana (Font Awesome 6: solid dan brands). Yang disimpan ke database hanya kunci (mis. 'medal'),
 * bukan kelas CSS mentah, sehingga input tidak bisa menyisipkan kelas sembarang.
 * Nilai lama berupa emoji tetap diterima sebagai cadangan.
 */
export const BADGE_ICONS = {
  medal: 'fa-solid fa-medal', trophy: 'fa-solid fa-trophy', award: 'fa-solid fa-award', star: 'fa-solid fa-star',
  crown: 'fa-solid fa-crown', shield: 'fa-solid fa-shield-halved', usershield: 'fa-solid fa-user-shield',
  gem: 'fa-solid fa-gem', fire: 'fa-solid fa-fire', bolt: 'fa-solid fa-bolt', rocket: 'fa-solid fa-rocket',
  brain: 'fa-solid fa-brain', book: 'fa-solid fa-book-open', graduation: 'fa-solid fa-graduation-cap',
  certificate: 'fa-solid fa-certificate', handshake: 'fa-solid fa-handshake', bullhorn: 'fa-solid fa-bullhorn',
  bug: 'fa-solid fa-bug', lightbulb: 'fa-solid fa-lightbulb', check: 'fa-solid fa-circle-check',
  seedling: 'fa-solid fa-seedling', heart: 'fa-solid fa-heart', users: 'fa-solid fa-users',
  comments: 'fa-solid fa-comments', flag: 'fa-solid fa-flag', compass: 'fa-solid fa-compass',
  thumbtack: 'fa-solid fa-thumbtack', envelope: 'fa-solid fa-envelope', desktop: 'fa-solid fa-desktop',
  puzzle: 'fa-solid fa-puzzle-piece', card: 'fa-solid fa-credit-card', shieldheart: 'fa-solid fa-shield-heart',
  github: 'fa-brands fa-github', discord: 'fa-brands fa-discord', telegram: 'fa-brands fa-telegram',
  youtube: 'fa-brands fa-youtube', whatsapp: 'fa-brands fa-whatsapp', instagram: 'fa-brands fa-instagram',
  tiktok: 'fa-brands fa-tiktok', linkedin: 'fa-brands fa-linkedin', x: 'fa-brands fa-x-twitter',
  chrome: 'fa-brands fa-chrome', android: 'fa-brands fa-android', apple: 'fa-brands fa-apple', windows: 'fa-brands fa-windows'
};
export const isBadgeIcon = k => Object.prototype.hasOwnProperty.call(BADGE_ICONS, k);
