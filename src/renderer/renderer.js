const home = document.getElementById('home');
const btnHome = document.getElementById('btn-home');
const btnBack = document.getElementById('btn-back');
const btnForward = document.getElementById('btn-forward');
const btnReload = document.getElementById('btn-reload');
const btnExternal = document.getElementById('btn-external');
const btnMax = document.getElementById('win-max');
const maxIcon = document.getElementById('max-icon');

document.querySelectorAll('.card').forEach((card) => {
  card.addEventListener('click', () => window.hub.openSite(card.dataset.site));
});

document.getElementById('btn-steam').addEventListener('click', () => window.hub.openSite('steam'));
btnHome.addEventListener('click', () => window.hub.goHome());
btnBack.addEventListener('click', () => window.hub.back());
btnForward.addEventListener('click', () => window.hub.forward());
btnReload.addEventListener('click', () => window.hub.reload());
btnExternal.addEventListener('click', () => window.hub.openExternal());

document.getElementById('win-min').addEventListener('click', () => window.hub.minimize());
btnMax.addEventListener('click', () => window.hub.toggleMaximize());
document.getElementById('win-close').addEventListener('click', () => window.hub.close());
document.getElementById('brand').addEventListener('dblclick', () => window.hub.toggleMaximize());

const SQUARE = '<rect x="2.5" y="2.5" width="7" height="7" rx="1" />';
const RESTORE =
  '<rect x="2" y="4" width="6" height="6" rx="1" /><path d="M4.4 4V2.6a.6.6 0 0 1 .6-.6h4.4a.6.6 0 0 1 .6.6V7a.6.6 0 0 1-.6.6H8" />';

function applyWindowState(state) {
  maxIcon.innerHTML = state.maximized ? RESTORE : SQUARE;
  btnMax.title = state.maximized ? 'Restore' : 'Maximize';
}

window.hub.onWindowState(applyWindowState);
window.hub.queryWindow().then(applyWindowState);

window.hub.onNavState((state) => {
  const browsing = Boolean(state.siteId);
  home.hidden = browsing;
  document.body.classList.toggle('browsing', browsing);

  // Nav buttons stay in the bar at all times, greyed out on the homepage.
  btnHome.disabled = !browsing;
  btnReload.disabled = !browsing;
  btnBack.disabled = !state.canGoBack;
  btnForward.disabled = !state.canGoForward;

  btnExternal.hidden = !browsing;
});
