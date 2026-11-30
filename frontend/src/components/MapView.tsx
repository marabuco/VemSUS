import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import { useEffect } from 'react';
import L from 'leaflet';
import type { HealthUnit } from '../types';

const primaryIcon = new L.DivIcon({
  html: `<div style="width:24px;height:24px;background:#008C45;border:2px solid white;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,0.3)"></div>`,
  className: '',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
  popupAnchor: [0, -14],
});

const urgencyIcon = new L.DivIcon({
  html: `<div style="width:24px;height:24px;background:#C62828;border:2px solid white;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,0.3)"></div>`,
  className: '',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
  popupAnchor: [0, -14],
});

const userIcon = new L.DivIcon({
  html: `<div style="width:14px;height:14px;background:#1565C0;border:3px solid white;border-radius:50%;box-shadow:0 2px 8px rgba(0,0,0,0.4)"></div>`,
  className: '',
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

function RecenterMap({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => { map.setView([lat, lng], 13); }, [lat, lng, map]);
  return null;
}

interface MapViewProps {
  units: HealthUnit[];
  selectedUnit: HealthUnit | null;
  userLocation: { lat: number; lng: number } | null;
  onSelectUnit: (unit: HealthUnit) => void;
}

const CENTER_RECIFE: [number, number] = [-8.0580, -34.8958];

export default function MapView({ units, selectedUnit, userLocation, onSelectUnit }: MapViewProps) {
  const center = userLocation
    ? ([userLocation.lat, userLocation.lng] as [number, number])
    : CENTER_RECIFE;

  return (
    <div style={{ height: '100%', minHeight: 400, width: '100%' }} role="region" aria-label="Mapa de unidades de saúde">
      <MapContainer
        center={center}
        zoom={13}
        style={{ height: '100%', width: '100%' }}
        scrollWheelZoom={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
          // O site envia "Referrer-Policy: no-referrer" (privacidade), e o OpenStreetMap BLOQUEIA (403 "Access blocked") tiles
          // pedidos sem Referer. "origin" envia só https://seu-dominio/ (sem caminho nem parâmetros), apenas para as imagens do mapa.
          referrerPolicy="origin"
        />

        {userLocation && (
          <Marker
            position={[userLocation.lat, userLocation.lng]}
            icon={userIcon}
          >
            <Popup>Sua localização</Popup>
          </Marker>
        )}

        {units.map(unit => (
          <Marker
            key={unit.id}
            position={[unit.lat, unit.lng]}
            icon={['UPA', 'SAMU', 'Hospital'].includes(unit.type) ? urgencyIcon : primaryIcon}
            eventHandlers={{ click: () => onSelectUnit(unit) }}
          >
            <Popup>
              <div style={{ fontFamily: 'DM Sans, sans-serif', minWidth: 180 }}>
                <p style={{ fontWeight: 700, fontSize: 14, margin: '0 0 4px', color: '#26332D' }}>{unit.name}</p>
                <p style={{ fontSize: 12, color: '#4A5F53', margin: '0 0 8px' }}>{unit.type} · {unit.neighborhood}</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, marginBottom: 8 }}>
                  {unit.services.slice(0, 3).map(s => (
                    <span key={s} style={{ fontSize: 9, fontWeight: 700, padding: '1px 5px', background: '#DDF4E7', color: '#006B35', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{s}</span>
                  ))}
                </div>
                <button
                  onClick={() => onSelectUnit(unit)}
                  style={{ fontSize: 12, fontWeight: 600, color: 'white', background: '#008C45', border: 'none', padding: '5px 10px', cursor: 'pointer', width: '100%' }}
                >
                  Ver unidade
                </button>
              </div>
            </Popup>
          </Marker>
        ))}

        {selectedUnit && <RecenterMap lat={selectedUnit.lat} lng={selectedUnit.lng} />}
      </MapContainer>
    </div>
  );
}
