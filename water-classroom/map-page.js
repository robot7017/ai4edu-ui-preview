import {createSwanRiverMap, SWAN_RIVER_SPOTS as sites, renderPicker} from './field-map.js?build=paper1';
const $ = id => document.getElementById(id);
const key = 'labmate.paper.map';
const map = createSwanRiverMap($('swan-river-map-host'), {onSelectSpot: choose});
function choose(id) {
  const selected = sites.find(site => site.id === id);
  map.updateSpots(sites, {selectedSpotId: selected?.id});
  renderPicker($('class-roster-list'), $('spot-action-card'), sites, selected, choose);
  if (selected) {
    try { localStorage.setItem(key, id); } catch {}
  }
}
let saved;
try { saved = localStorage.getItem(key); } catch {}
choose(saved);
function animate() {
  if (document.hidden) map.stopAnimation();
  else map.startAnimation();
}
document.addEventListener('visibilitychange', animate);
animate();
