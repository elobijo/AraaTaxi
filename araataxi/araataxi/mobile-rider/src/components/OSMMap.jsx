import { WebView } from 'react-native-webview'

/**
 * Embedded Leaflet + OpenStreetMap map for React Native.
 * Renders inside a WebView — no native deps, no map API keys, works on
 * very low-end Android devices common in South Sudan.
 */
export default function OSMMap({ center, markers = [], polyline = null }) {
  const html = `
<!doctype html><html><head>
<meta name="viewport" content="initial-scale=1.0,maximum-scale=1.0,user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="https://unpkg.com/@mapbox/polyline@1.1.1/src/polyline.js"></script>
<style>html,body,#map{height:100%;margin:0;padding:0}</style>
</head><body>
<div id="map"></div>
<script>
  var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([${center.lat}, ${center.lon}], 14);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
  var ms = ${JSON.stringify(markers)};
  ms.forEach(function(m){
    L.marker([m.lat, m.lon]).addTo(map).bindPopup(m.label || '');
  });
  var p = ${polyline ? `'${polyline}'` : 'null'};
  if (p && window.polyline) {
    var coords = window.polyline.decode(p);
    var line = L.polyline(coords, { color: '#f97316', weight: 5 }).addTo(map);
    map.fitBounds(line.getBounds(), { padding: [30,30] });
  }
</script></body></html>`
  return <WebView originWhitelist={['*']} source={{ html }} style={{ flex: 1 }} />
}
