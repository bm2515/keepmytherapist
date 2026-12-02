"use client";

import L from "leaflet";
import {useEffect,useRef} from "react";
import type {Match} from "../lib/match";
import {locations} from "../lib/model";

export function pinColor(match:Match) {
  return match.inNetwork ? match.provider.openingDays === null ? "#697a80" : "#087d6c" : match.provider.openingDays === null ? "#697a80" : "#935d29";
}
export default function ProviderMap({matches,selected,onSelect,location}:{matches:Match[];selected:string;onSelect:(id:string)=>void; location:string}) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  useEffect(() => {
    if (!host.current) return;
    const instance = L.map(host.current,{scrollWheelZoom:false}).setView([40.731,-73.959],11);
    L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png", {
      attribution:"&copy; <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a> &copy; <a href='https://carto.com/attributions'>CARTO</a>", maxZoom:19,
    }).addTo(instance);
    map.current = instance;
    layer.current = L.layerGroup().addTo(instance);
    return () => { instance.remove(); map.current = null; layer.current = null; };
  },[]);
  useEffect(() => {
    const center = locations.find((place) => place.name === location);
    if (center) map.current?.setView([center.lat, center.lng],12);
    else map.current?.setView([40.731,-73.959],11);
  },[location]);
  useEffect(() => {
    const pins = layer.current;
    if (!pins) return;
    pins.clearLayers();
    const active = matches.find((match) => match.provider.id === selected);
    const ordered = [...matches.filter((match) => match !== active),...(active ? [active] : [])];
    for (const match of ordered) {
      const {provider} = match;
      const focused = provider.id === selected;
      const label = document.createElement("span");
      label.textContent = provider.name;
      L.circleMarker([provider.lat,provider.lng],{radius:focused ? 11 : 6,color:"#fff",weight:focused ? 4 : 2,fillColor:pinColor(match),fillOpacity:1})
        .addTo(pins).bindTooltip(label).on("click",() => onSelect(provider.id));
    }
  },[matches,onSelect,selected]);
  useEffect(() => {
    const active = matches.find((match) => match.provider.id === selected);
    if (active && map.current && !map.current.getBounds().contains([active.provider.lat,active.provider.lng])) {
      map.current.panTo([active.provider.lat,active.provider.lng],{animate:false});
    }
  },[matches,selected]);
  return <div className="map" ref={host} aria-label="Map of sample NYC therapist matches" />;
}
