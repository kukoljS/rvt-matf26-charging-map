// The page doesn't know where the API is: it comes from the address, ?api=http://...
const API_URL = new URLSearchParams(location.search).get("api");
const SERBIA_CENTER = [44.0165, 21.0059];

const status = document.querySelector("#status");

// The map of Serbia, with OpenStreetMap tiles. The markers go into one group, so they are easy to clear.
const map = L.map("map").setView(SERBIA_CENTER, 7);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "&copy; OpenStreetMap contributors",
}).addTo(map);
const markers = L.markerClusterGroup({
  minClusterSize: 2,
  maxClusterRadius: 40,
  disableClusteringAtZoom: 12,
});
map.addLayer(markers);

const legend = L.control({ position: "bottomright" });
legend.onAdd = () => {
  const div = L.DomUtil.create("div", "power-legend");
  div.innerHTML = `
    <strong>Snaga punjača (kW)</strong><br>
    <i class="legend-low"></i> Niska<br>
    <i class="legend-medium"></i> Srednja<br>
    <i class="legend-high"></i> Visoka<br>
    <i class="legend-unknown"></i> Nepoznata snaga
  `;
  return div;
}

legend.addTo(map);
// TODO: the popup for one charger: naziv, adresa, grad i poštanski broj, broj priključaka, verifikovan, ID.
//       Write "N/A" when a value is missing. Use textContent, not innerHTML: the text comes from OCM.
// const popupFor = (charger) => { ... };
const popupFor = (charger) => {
  const naziv = charger.title || "Naziv nije dostupan";
  const adresa = charger.address || "Adresa nije dostupna";
  const grad = charger.town || "Grad nije dostupan";
  const postanskiBroj = charger.postcode || "Poštanski broj nije dostupan";
  const brojPrikljucaka = charger.numberOfPoints !== undefined && charger.numberOfPoints !== null ? charger.numberOfPoints : "Broj priključaka nepoznat";
  const verifikovan = charger.isRecentlyVerified !== undefined ? (charger.isRecentlyVerified ? "Da" : "Ne") : "Nije poznato";
  const id = charger.chargerId !== undefined && charger.chargerId !== null ? charger.chargerId : "Nepoznat ID";
  const power = charger.power !== null && charger.power !== undefined ? charger.power : "Snaga nepoznata";

  return `
    <strong>Naziv:</strong> ${naziv}<br>
    <strong>Adresa:</strong> ${adresa}<br>
    <strong>Grad:</strong> ${grad}<br>
    <strong>Poštanski broj:</strong> ${postanskiBroj}<br>
    <strong>Broj priključaka:</strong> ${brojPrikljucaka}<br>
    <strong>Verifikovan:</strong> ${verifikovan}<br>
    <strong>ID:</strong> ${id} <br>
    <strong>Snaga (kW):</strong> ${power}
  `;
};

// TODO: one marker per charger, L.marker([latitude, longitude]).bindPopup(...).addTo(markers),
//       zoom the map to them (map.fitBounds) and write "Prikazano N punjača" into status.
// const showChargers = (data) => { ... };
const showChargers = (data) => {
  markers.clearLayers(); // Clear existing markers

  if (!data || data.length === 0) {
    status.textContent = "Nema pronađenih punjača.";
    return;
  }

  const bounds = [];

  const powerColor = (power) => {
  if (power == null || power === "" || !Number.isFinite(Number(power))) {
    return "#777"; // unknown
  }

  const kw = Number(power);
  if (kw <= 22) return "#2ca25f"; // lower power
  if (kw <= 50) return "#feb24c"; // medium power
  return "#de2d26"; // high power
};

  data.forEach((charger) => {
    const color = powerColor(charger.power);

    const icon = L.divIcon({
      className: "charger-marker",
      html: `<span style="background-color: ${color}"></span>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });

    const marker = L.marker([charger.latitude, charger.longitude], 
      { icon }
    )
      .bindPopup(popupFor(charger))
      
      markers.addLayer(marker);
    bounds.push([charger.latitude, charger.longitude]);
  });

  map.fitBounds(bounds); // Zoom the map to fit all markers
  status.textContent = `Prikazano ${data.length} punjača.`;
};

const loadChargers = async (town) => {
  // TODO: GET `${API_URL}/chargers?town=...` with fetch, then showChargers(...) with the answer
  status.textContent = `TODO: pretraga za "${town}" još nije napravljena`;
  fetch(`${API_URL}/chargers?town=${encodeURIComponent(town)}`)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      return response.json();
    })
    .then((data) => {
      showChargers(data.chargers);
    })
    .catch((error) => {
      console.error("Greška pri učitavanju punjača:", error);
      status.textContent = `Greška pri učitavanju punjača: ${error.message}`;
    });
};

document.querySelector("#search").addEventListener("submit", (event) => {
  event.preventDefault();
  loadChargers(document.querySelector("#town").value).catch((error) => {
    status.textContent = `Greška: ${error.message}. Detalji su u konzoli browsera.`;
  });
});

if (!API_URL) {
  status.textContent = "Dodaj ?api=<URL iz npm run url> na kraj adrese stranice.";
}
