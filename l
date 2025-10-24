import React, { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMapEvents, Circle } from "react-leaflet";
import L, { divIcon, point } from "leaflet";
import "leaflet/dist/leaflet.css";

/**
 * ⚡ Bolt-like Transport + Delivery PWA (React)
 * -------------------------------------------------
 * Update: Advanced tracking mode
 * - On load, shows vehicles within 1 km of the user (if geolocation is allowed).
 * - Big green "X min" bubble (Bolt-style) at the user's location = ETA of the nearest available vehicle.
 * - 1 km ring around user; nearby vehicles highlighted; others dimmed.
 * - Same simulator: request a courier, vehicle animates pickup → drop.
 */

/**
 * --------------------
 *   CONFIG & CONSTANTS
 * --------------------
 */
const DEFAULT_CENTER = { lat: 16.8409, lng: 96.1735 }; // Yangon as default center
const VEHICLE_COUNT = 30; // simulated fleet size
const SIM_SPEED_MS = 1200; // simulation tick speed
const VEHICLE_SPEEDS = { car: 17, motorcycle: 22, bike: 8 }; // m/s (rough demo values)
const NEARBY_RADIUS_M = 1000; // 1 km
const ROAD_FACTOR = 1.35; // inflate straight-line to road ETA

// Tile layer note: for production, use your own tile server or a provider with an API key/terms.
const TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTR = "&copy; OpenStreetMap contributors";

/**
 * --------------------
 *   TYPES (JSDoc-style)
 * --------------------
 */
/** @typedef {"car"|"motorcycle"|"bike"} VehicleType */
/** @typedef {{id:string,type:VehicleType,lat:number,lng:number,heading:number,speed:number,assignedOrderId?:string}} Vehicle */
/** @typedef {{id:string,pickup:{lat:number,lng:number},dropoff:{lat:number,lng:number},assignedVehicleId?:string,status:"searching"|"assigned"|"picking_up"|"delivering"|"complete"}} DeliveryOrder */

/**
 * --------------------
 *   UTILS
 * --------------------
 */
const toRad = (deg) => (deg * Math.PI) / 180;
const toDeg = (rad) => (rad * 180) / Math.PI;

function haversine(a, b) {
  const R = 6371000; // meters
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const la1 = toRad(a.lat);
  const la2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(la1) * Math.cos(la2) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function bearing(a, b) {
  const la1 = toRad(a.lat), la2 = toRad(b.lat), dLng = toRad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(la2);
  const x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function moveTowards(start, end, meters) {
  const d = haversine(start, end);
  if (d === 0 || meters >= d) return { lat: end.lat, lng: end.lng };
  const frac = meters / d;
  return {
    lat: start.lat + (end.lat - start.lat) * frac,
    lng: start.lng + (end.lng - start.lng) * frac,
  };
}

function randomInRadius(center, radiusMeters) {
  const r = radiusMeters * Math.sqrt(Math.random());
  const theta = Math.random() * 2 * Math.PI;
  const dx = (r * Math.cos(theta)) / 111320; // rough meters to deg lon at equator
  const dy = (r * Math.sin(theta)) / 110540; // rough meters to deg lat
  return { lat: center.lat + dy, lng: center.lng + dx };
}

function nearestVehicle(vehicles, point) {
  let best = null, bestD = Infinity;
  for (const v of vehicles) {
    const d = haversine({ lat: v.lat, lng: v.lng }, point);
    if (d < bestD) { bestD = d; best = v; }
  }
  return { vehicle: best, distance: bestD };
}

// Simple straight polyline path approximator (for demo; replace with turn-by-turn Directions API in prod)
function straightPath(a, b) {
  return [ [a.lat, a.lng], [b.lat, b.lng] ];
}

/**
 * Create Leaflet DivIcons so we don't rely on image assets.
 */
const icon = (label, bg) => divIcon({
  html: `<div class="flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-bold" style="background:${bg};color:white;border:2px solid rgba(255,255,255,.9);box-shadow:0 1px 6px rgba(0,0,0,.25)">${label}</div>`,
  className: "",
  iconSize: point(24, 24),
  iconAnchor: [12, 12],
});
const carIcon = icon("C", "#2563eb");
const motoIcon = icon("M", "#16a34a");
const bikeIcon = icon("B", "#f59e0b");
const userIcon = icon("U", "#dc2626");
const storeIcon = icon("S", "#7c3aed");
const dropIcon = icon("D", "#111827");

function vehicleIcon(type) {
  if (type === "car") return carIcon;
  if (type === "motorcycle") return motoIcon;
  return bikeIcon;
}

function bubbleIcon(minutes) {
  const html = `
    <div style="display:flex;align-items:center;justify-content:center;width:64px;height:64px;border-radius:9999px;background:#16a34a;color:white;box-shadow:0 6px 16px rgba(0,0,0,.28);border:4px solid rgba(255,255,255,.9)">
      <div style="text-align:center;line-height:0.9">
        <div style="font-weight:800;font-size:22px">${minutes}</div>
        <div style="font-size:12px">min</div>
      </div>
    </div>`;
  return divIcon({ html, className: "", iconSize: point(64, 64), iconAnchor: [32, 64] });
}

/**
 * --------------------
 *   MAIN APP
 * --------------------
 */
export default function App() {
  const [center, setCenter] = useState(DEFAULT_CENTER);
  const [me, setMe] = useState(null); // {lat, lng}
  const [vehicles, setVehicles] = useState([]); // Vehicle[]
  const [orders, setOrders] = useState([]); // DeliveryOrder[]
  const [pickup, setPickup] = useState(null);
  const [dropoff, setDropoff] = useState(null);
  const [phase, setPhase] = useState("idle"); // idle | pick | drop | searching | active
  const [assigned, setAssigned] = useState(null); // {orderId, vehicleId}
  const [lastTick, setLastTick] = useState(Date.now());
  const [advanced, setAdvanced] = useState(true);

  // initialize simulated fleet
  useEffect(() => {
    const types = ["car", "motorcycle", "bike"];
    const initial = Array.from({ length: VEHICLE_COUNT }).map((_, i) => {
      const type = types[i % types.length];
      const pos = randomInRadius(DEFAULT_CENTER, 4500 + Math.random() * 4500);
      const heading = Math.random() * 360;
      const speed = VEHICLE_SPEEDS[type];
      return { id: `veh_${i}`, type, lat: pos.lat, lng: pos.lng, heading, speed };
    });
    setVehicles(initial);
  }, []);

  // geolocation tracking for user
  useEffect(() => {
    if (!navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setMe({ lat: latitude, lng: longitude });
        setCenter((c) => c || { lat: latitude, lng: longitude });
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 12000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  // simulation ticker: random walk + follow assignments
  useEffect(() => {
    const t = setInterval(() => {
      setVehicles((prev) => {
        return prev.map((v) => {
          if (v.assignedOrderId) return v; // controlled by order logic
          const jitter = (Math.random() - 0.5) * 30; // heading jitter
          const newHeading = (v.heading + jitter + 360) % 360;
          const meters = v.speed * (SIM_SPEED_MS / 1000);
          const step = destinationPoint({ lat: v.lat, lng: v.lng }, newHeading, meters);
          return { ...v, lat: step.lat, lng: step.lng, heading: newHeading };
        });
      });
      setLastTick(Date.now());
    }, SIM_SPEED_MS);
    return () => clearInterval(t);
  }, []);

  // order lifecycle driver: move assigned vehicle to pickup then dropoff
  useEffect(() => {
    const t = setInterval(() => {
      setOrders((orders) => {
        const newOrders = orders.map((o) => {
          if (o.status === "complete" || !o.assignedVehicleId) return o;
          const vIndex = vehicles.findIndex((v) => v.id === o.assignedVehicleId);
          if (vIndex === -1) return o;
          const v = vehicles[vIndex];
          const meters = v.speed * (SIM_SPEED_MS / 1000);

          if (o.status === "assigned" || o.status === "picking_up") {
            const cur = { lat: v.lat, lng: v.lng };
            const next = moveTowards(cur, o.pickup, meters);
            vehicles[vIndex] = { ...v, lat: next.lat, lng: next.lng, assignedOrderId: o.id };
            const d = haversine(next, o.pickup);
            if (d < 12) {
              return { ...o, status: "delivering" };
            }
            return { ...o, status: "picking_up" };
          }
          if (o.status === "delivering") {
            const cur = { lat: vehicles[vIndex].lat, lng: vehicles[vIndex].lng };
            const next = moveTowards(cur, o.dropoff, meters);
            vehicles[vIndex] = { ...vehicles[vIndex], lat: next.lat, lng: next.lng, assignedOrderId: o.id };
            const d = haversine(next, o.dropoff);
            if (d < 12) {
              vehicles[vIndex] = { ...vehicles[vIndex], assignedOrderId: undefined };
              if (assigned?.orderId === o.id) setAssigned(null);
              return { ...o, status: "complete" };
            }
            return o;
          }
          return o;
        });
        return newOrders;
      });
    }, SIM_SPEED_MS);
    return () => clearInterval(t);
  }, [vehicles, assigned]);

  // map click handler phases: pick pickup then dropoff
  function ClickCatcher() {
    useMapEvents({
      click(e) {
        const { latlng } = e;
        if (phase === "pick") {
          setPickup({ lat: latlng.lat, lng: latlng.lng });
          setPhase("drop");
        } else if (phase === "drop") {
          setDropoff({ lat: latlng.lat, lng: latlng.lng });
          setPhase("idle");
        }
      },
    });
    return null;
  }

  function startPlan() {
    setPickup(null); setDropoff(null); setPhase("pick");
  }

  function requestCourier() {
    if (!pickup || !dropoff) return;
    const free = vehicles.filter((v) => !v.assignedOrderId);
    const { vehicle } = nearestVehicle(free, pickup);
    if (!vehicle) return;
    const orderId = `ord_${Date.now()}`;
    const vIndex = vehicles.findIndex((v) => v.id === vehicle.id);
    vehicles[vIndex] = { ...vehicles[vIndex], assignedOrderId: orderId };
    setOrders((o) => [
      ...o,
      { id: orderId, pickup, dropoff, assignedVehicleId: vehicle.id, status: "assigned" },
    ]);
    setAssigned({ orderId, vehicleId: vehicle.id });
  }

  // NEARBY computations (for advanced tracking)
  const nearby = useMemo(() => {
    if (!me) return { vehicles: [], nearest: null, minutes: null };
    const free = vehicles.filter((v) => !v.assignedOrderId);
    const in1km = free.filter((v) => haversine({ lat: v.lat, lng: v.lng }, me) <= NEARBY_RADIUS_M);
    const { vehicle: nearest, distance } = nearestVehicle(free, me);
    if (!nearest) return { vehicles: in1km, nearest: null, minutes: null };
    const seconds = (distance * ROAD_FACTOR) / nearest.speed;
    const minutes = Math.max(1, Math.round(seconds / 60));
    return { vehicles: in1km, nearest, minutes };
  }, [me, vehicles, lastTick]);

  // ETAs for active order panel
  const eta = useMemo(() => {
    if (!assigned) return null;
    const order = orders.find((o) => o.id === assigned.orderId);
    const veh = vehicles.find((v) => v.id === assigned.vehicleId);
    if (!order || !veh) return null;
    if (order.status === "picking_up" || order.status === "assigned") {
      const d = haversine({ lat: veh.lat, lng: veh.lng }, order.pickup) * ROAD_FACTOR;
      return `${Math.max(1, Math.round(d / veh.speed / 60))} min to pickup`;
    }
    if (order.status === "delivering") {
      const d = haversine({ lat: veh.lat, lng: veh.lng }, order.dropoff) * ROAD_FACTOR;
      return `${Math.max(1, Math.round(d / veh.speed / 60))} min to dropoff`;
    }
    return null;
  }, [assigned, orders, vehicles, lastTick]);

  const activeOrder = useMemo(() => assigned ? orders.find(o => o.id === assigned.orderId) : null, [assigned, orders]);

  return (
    <div className="w-full h-full min-h-screen flex flex-col">
      {/* Header */}
      <header className="p-3 border-b bg-white/80 backdrop-blur z-10">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="text-xl font-semibold">⚡ Transport & Delivery Demo</span>
            <span className="hidden md:inline text-sm text-gray-500">Realtime map • 1 km nearby preview • offline-friendly PWA</span>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs flex items-center gap-2">
              <input type="checkbox" checked={advanced} onChange={(e)=>setAdvanced(e.target.checked)} /> Advanced tracking
            </label>
            <button onClick={startPlan} className="px-3 py-1.5 rounded-xl bg-black text-white text-sm">Plan new delivery</button>
            <button onClick={requestCourier} disabled={!pickup || !dropoff} className="px-3 py-1.5 rounded-xl border text-sm disabled:opacity-40">Request courier</button>
          </div>
        </div>
      </header>

      {/* Map */}
      <div className="flex-1">
        <MapContainer center={[center.lat, center.lng]} zoom={13} className="w-full h-[70vh] md:h-[78vh]">
          <TileLayer url={TILE_URL} attribution={TILE_ATTR} />
          <ClickCatcher />

          {/* User + 1km ring + Bolt-style bubble */}
          {me && (
            <>
              <Marker position={[me.lat, me.lng]} icon={userIcon}>
                <Popup>You are here</Popup>
              </Marker>
              <Circle center={[me.lat, me.lng]} radius={NEARBY_RADIUS_M} pathOptions={{ color: "#16a34a", weight: 1, dashArray: "6 8", opacity: 0.8 }} />
              {advanced && nearby.minutes && (
                <Marker position={[me.lat, me.lng]} icon={bubbleIcon(nearby.minutes)} />
              )}
            </>
          )}

          {/* Pickup/Drop markers */}
          {pickup && (
            <Marker position={[pickup.lat, pickup.lng]} icon={storeIcon}>
              <Popup>Pickup (store)</Popup>
            </Marker>
          )}
          {dropoff && (
            <Marker position={[dropoff.lat, dropoff.lng]} icon={dropIcon}>
              <Popup>Dropoff (customer)</Popup>
            </Marker>
          )}

          {/* Vehicles (nearby highlighted, others dimmed) */}
          {vehicles.map((v) => {
            const pos = [v.lat, v.lng];
            const isNearby = me ? haversine({ lat: v.lat, lng: v.lng }, me) <= NEARBY_RADIUS_M : false;
            const iconUsed = vehicleIcon(v.type);
            return (
              <Marker key={v.id} position={pos} icon={iconUsed} opacity={advanced ? (isNearby ? 1 : 0.35) : 1}>
                <Popup>
                  <div className="text-sm">
                    <div className="font-semibold">{v.type.toUpperCase()}</div>
                    <div>ID: {v.id}</div>
                    <div>{v.assignedOrderId ? "On trip" : (isNearby ? "Nearby (≤1 km)" : "Farther away")}</div>
                  </div>
                </Popup>
              </Marker>
            );
          })}

          {/* Draw simple straight-line routes */}
          {activeOrder && (
            <>
              <Polyline positions={straightPath(activeOrder.pickup, activeOrder.dropoff)} />
              <Circle center={[activeOrder.pickup.lat, activeOrder.pickup.lng]} radius={120} pathOptions={{ color: "#7c3aed", weight: 1, dashArray: "4 6" }} />
            </>
          )}
        </MapContainer>
      </div>

      {/* Info Panel */}
      <div className="p-3 md:p-4 bg-white border-t">
        <div className="max-w-6xl mx-auto grid md:grid-cols-3 gap-3">
          <div className="p-3 rounded-2xl border">
            <div className="text-xs uppercase tracking-wide text-gray-500">Planner</div>
            <div className="mt-1 text-sm">
              Click the map to set <span className="font-semibold">Pickup</span> then <span className="font-semibold">Dropoff</span>.
              Status: <span className="font-mono">{phase}</span>
            </div>
            <div className="mt-2 text-sm">Pickup: {pickup ? `${pickup.lat.toFixed(4)}, ${pickup.lng.toFixed(4)}` : "—"}</div>
            <div className="text-sm">Dropoff: {dropoff ? `${dropoff.lat.toFixed(4)}, ${dropoff.lng.toFixed(4)}` : "—"}</div>
          </div>

          <div className="p-3 rounded-2xl border">
            <div className="text-xs uppercase tracking-wide text-gray-500">Nearby Preview</div>
            <div className="mt-1 text-sm">
              {me ? (
                <>
                  <div>Vehicles within 1 km: <span className="font-semibold">{nearby.vehicles.length}</span></div>
                  <div>Fastest pickup ETA: <span className="font-semibold">{nearby.minutes ? `${nearby.minutes} min` : "—"}</span></div>
                </>
              ) : (
                <div>Allow geolocation to see vehicles around you.</div>
              )}
            </div>
          </div>

          <div className="p-3 rounded-2xl border">
            <div className="text-xs uppercase tracking-wide text-gray-500">Active Delivery</div>
            {activeOrder ? (
              <div className="mt-1 text-sm">
                <div>Order: <span className="font-mono">{activeOrder.id}</span></div>
                <div>Vehicle: <span className="font-mono">{activeOrder.assignedVehicleId}</span></div>
                <div>Status: <span className="font-medium">{activeOrder.status}</span></div>
                <div>ETA: {eta || "—"}</div>
              </div>
            ) : (
              <div className="mt-1 text-sm">No active orders.</div>
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="text-center text-xs text-gray-500 py-2">Demo only — replace straight lines with a Directions API for real routing.</footer>
    </div>
  );
}

/**
 * Compute the destination point given start/heading/distance using simple equirectangular approximation.
 * Good enough for short demo steps.
 */
function destinationPoint(start, headingDeg, distanceMeters) {
  const R = 6371000; // Earth radius
  const δ = distanceMeters / R;
  const θ = toRad(headingDeg);
  const φ1 = toRad(start.lat);
  const λ1 = toRad(start.lng);

  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ));
  const λ2 = λ1 + Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2));

  return { lat: toDeg(φ2), lng: ((toDeg(λ2) + 540) % 360) - 180 };
}
