// The page's entry: only the account screen (log in, register, welcome back, guest) over the title picture. Nothing of
// the game is fetched or built until the player is through it, so the screen answers at once; then the game itself
// (main.js) is loaded behind the loading bar.
import { Account } from './account.js';

const Q = new URLSearchParams(location.search);
Account.init({
  skip: Q.has('auto'),
  onDone: () => import('./main.js').catch(e => { console.error(e); const l = document.getElementById('load'); l.textContent = 'Could not load the game. Check your connection and reload.'; }),
});
