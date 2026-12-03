"use client";

import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import L from "leaflet";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Star, X } from "lucide-react";
import { profileDetails, type Bounds } from "../lib/explore";
import type { Provider } from "../lib/model";

type Point = {lat:number;lng:number};
export type MapPin = {provider:Provider;state:"network"|"out"|"off"};
type MapProps = {center:Point;radius:number;pins:MapPin[];className?:string;selected?:string;highlighted?:string;onSelect?:(id:string)=>void;
  onViewport?:(bounds:Bounds)=>void;onHighlight?:(id:string|null)=>void;profilePreviews?:boolean;areaRevision?:number};
type Marker = {point:Point;node:HTMLElement};
type MapView = {
  zoom:()=>number;
  bounds:()=>Bounds|null;
  fit:(points:Point[],center:Point,radius:number)=>void;
  markers:(items:Marker[])=>void;
  dispose:()=>void;
};

const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
let googleLibrary:Promise<{maps:google.maps.MapsLibrary;core:google.maps.CoreLibrary}>|undefined;
let googleAuthFailed = false;
const authListeners = new Set<()=>void>();

function loadGoogle() {
  if (!googleLibrary) {
    (window as Window & {gm_authFailure?:()=>void}).gm_authFailure = () => {
      googleAuthFailed = true;
      authListeners.forEach((listener) => listener());
    };
    setOptions({key,v:"weekly"});
    googleLibrary = Promise.all([importLibrary("maps"),importLibrary("core")]).then(([maps,core]) => ({maps,core}));
  }
  return googleLibrary;
}

function leafletView(host:HTMLElement,onZoom:()=>void,onMove:()=>void,onDrag:()=>void,browse:boolean):MapView {
  const map = L.map(host,{scrollWheelZoom:browse}).setView([40.731,-73.959],11);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:"&copy; <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a>",maxZoom:19,className:"soft-map-tiles"}).addTo(map);
  const markers = L.layerGroup().addTo(map);
  const area = L.layerGroup().addTo(map);
  const observer = new ResizeObserver(() => map.invalidateSize({pan:false}));
  observer.observe(host);
  map.on("zoomend",onZoom);
  map.on("moveend",onMove);
  map.on("dragstart",onDrag);
  let fitted = false;
  return {
    zoom:() => map.getZoom(),
    bounds:() => {
      const bounds = map.getBounds();
      return {west:bounds.getWest(),east:bounds.getEast(),south:bounds.getSouth(),north:bounds.getNorth()};
    },
    fit(points,center,radius) {
      area.clearLayers();
      const bounds = points.length ? L.latLngBounds(points.map(({lat,lng}) => [lat,lng])) :
        L.circle(center,{radius:radius*1609.344,color:"#7656ef",weight:1.5,fillOpacity:.07,interactive:false}).addTo(area).getBounds();
      map.fitBounds(bounds,{padding:[38,36],maxZoom:16,animate:fitted&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches});
      fitted = true;
    },
    markers(items) {
      markers.clearLayers();
      for (const {point,node} of items) L.marker(point,{keyboard:false,interactive:false,icon:L.divIcon({className:"map-price-host",html:node,iconSize:[0,0]})}).addTo(markers);
    },
    dispose() { observer.disconnect();map.remove(); },
  };
}

function googleView(host:HTMLElement,{maps,core}:Awaited<ReturnType<typeof loadGoogle>>,onZoom:()=>void,onMove:()=>void,onDrag:()=>void):MapView {
  const map = new maps.Map(host,{
    center:{lat:40.731,lng:-73.959},zoom:11,maxZoom:16,gestureHandling:"cooperative",mapTypeControl:false,streetViewControl:false,fullscreenControl:false,zoomControl:true,cameraControl:false,
    styles:[{stylers:[{saturation:-42}]},{featureType:"poi",stylers:[{visibility:"off"}]},{featureType:"water",stylers:[{color:"#dce6f0"}]}],
  });
  const overlays:google.maps.OverlayView[] = [];
  const zoom = map.addListener("zoom_changed",onZoom);
  const move = map.addListener("idle",onMove);
  const drag = map.addListener("dragstart",onDrag);
  let circle:google.maps.Circle|undefined;
  function clear() { for (const overlay of overlays.splice(0)) overlay.setMap(null); }
  return {
    zoom:() => map.getZoom() ?? 11,
    bounds:() => map.getBounds()?.toJSON() ?? null,
    fit(points,center,radius) {
      circle?.setMap(null);
      if (points.length) {
        const bounds = new core.LatLngBounds();
        points.forEach((point) => bounds.extend(point));
        map.fitBounds(bounds,38);
      } else {
        circle = new maps.Circle({map,center,radius:radius*1609.344,strokeColor:"#7656ef",strokeWeight:1.5,fillColor:"#7656ef",fillOpacity:.07,clickable:false});
        const bounds = circle.getBounds();
        if (bounds) map.fitBounds(bounds,38);
      }
    },
    markers(items) {
      clear();
      for (const {point,node} of items) {
        const overlay = new maps.OverlayView();
        overlay.onAdd = () => {
          maps.OverlayView.preventMapHitsAndGesturesFrom(node);
          overlay.getPanes()?.overlayMouseTarget.append(node);
        };
        overlay.draw = () => {
          const position = overlay.getProjection().fromLatLngToDivPixel(new core.LatLng(point));
          if (position) { node.style.left = `${position.x}px`; node.style.top = `${position.y}px`; }
        };
        overlay.onRemove = () => node.remove();
        overlay.setMap(map);
        overlays.push(overlay);
      }
    },
    dispose() { clear();circle?.setMap(null);zoom.remove();move.remove();drag.remove();host.replaceChildren(); },
  };
}

function priceNode(members:MapPin[],selected:string|undefined,open:()=>void) {
  const pin = members[0];
  const off = pin.state==="off";
  const node = document.createElement(off ? "span" : "button");
  node.className = `map-price ${pin.state}${members.some(({provider}) => provider.id===selected) ? " is-selected" : ""}`;
  node.dataset.providerIds = members.map(({provider}) => provider.id).join(" ");
  node.textContent = off ? "" : `$${pin.provider.fee}${members.length>1 ? ` · +${members.length-1}` : ""}`;
  if (node instanceof HTMLButtonElement) {
    node.type = "button";
    node.setAttribute("aria-label",`${pin.provider.name}, estimated $${pin.provider.fee} per session${members.length>1 ? `, ${members.length-1} more nearby` : ""}`);
    node.addEventListener("mouseenter",open);
    node.addEventListener("focus",open);
    node.addEventListener("click",(event) => {event.stopPropagation();open();});
  }
  return node;
}

function pointOnMap({lat,lng}:Point,zoom:number) {
  const scale = 256*2**zoom;
  const sin = Math.sin(lat*Math.PI/180);
  return {x:(lng+180)/360*scale,y:(.5-Math.log((1+sin)/(1-sin))/(4*Math.PI))*scale};
}

function groupPins(pins:MapPin[],zoom:number) {
  const groups:{x:number;y:number;members:MapPin[]}[] = [];
  for (const pin of pins) {
    if (pin.state==="off") { groups.push({...pointOnMap(pin.provider,zoom),members:[pin]});continue; }
    const {x,y} = pointOnMap(pin.provider,zoom);
    const prior = groups.find((group) => group.members[0].state!=="off" && Math.abs(group.x-x)<56 && Math.abs(group.y-y)<26);
    if (prior) prior.members.push(pin);
    else groups.push({x,y,members:[pin]});
  }
  return groups.map(({members}) => members);
}

export default function ExplorerMap({center,radius,pins,className="explorer-map",selected,highlighted,onSelect,onViewport,onHighlight,profilePreviews=false,areaRevision}:MapProps) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<MapView|null>(null);
  const carousel = useRef<HTMLDivElement>(null);
  const [engine,setEngine] = useState<"google"|"leaflet"|null>(null);
  const [zoom,setZoom] = useState(11);
  const [open,setOpen] = useState<{members:MapPin[];source:MapPin[]}|null>(null);
  const [position,setPosition] = useState(0);
  const visible = open?.source===pins ? open.members : [];
  const activePreview = visible[position]?.provider.id;
  const browse = Boolean(onViewport);
  const viewportHandler = useRef(onViewport);
  const inputAt = useRef(0);
  const browseFit = useRef<{engine:string;center:Point;radius:number;revision?:number}|null>(null);
  useEffect(() => {viewportHandler.current=onViewport;},[onViewport]);
  useEffect(() => {onHighlight?.(activePreview ?? null);},[activePreview,onHighlight]);

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let disposed = false;
    const onZoom = () => setZoom(map.current?.zoom() ?? 11);
    const onDrag = () => {inputAt.current=Infinity;};
    const onMove = () => {
      if (!inputAt.current || Date.now()-inputAt.current>2500) return;
      inputAt.current=0;
      const bounds = map.current?.bounds();
      if (bounds) viewportHandler.current?.(bounds);
    };
    const arm = () => {inputAt.current=Date.now();};
    const onWheel = (event:WheelEvent) => {if (!key || googleAuthFailed || event.ctrlKey || event.metaKey) arm();};
    const onClick = (event:MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('button[aria-label*="Zoom"],.leaflet-control-zoom a')) arm();
    };
    const onKey = (event:KeyboardEvent) => {
      if (["+","-","=","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(event.key)) arm();
    };
    if (browse) {
      container.addEventListener("wheel",onWheel,true);
      container.addEventListener("click",onClick,true);
      container.addEventListener("dblclick",arm,true);
      container.addEventListener("keydown",onKey,true);
    }
    const fallback = () => {
      if (disposed) return;
      authListeners.delete(fallback);
      map.current?.dispose();
      map.current = leafletView(container,onZoom,onMove,onDrag,browse);
      setEngine("leaflet");onZoom();
    };
    if (!key || googleAuthFailed) fallback();
    else {
      authListeners.add(fallback);
      loadGoogle().then((library) => {
        if (disposed || googleAuthFailed) return;
        map.current = googleView(container,library,onZoom,onMove,onDrag);
        setEngine("google");onZoom();
      }).catch(fallback);
    }
    return () => {
      disposed = true;
      container.removeEventListener("wheel",onWheel,true);
      container.removeEventListener("click",onClick,true);
      container.removeEventListener("dblclick",arm,true);
      container.removeEventListener("keydown",onKey,true);
      authListeners.delete(fallback);
      map.current?.dispose();
      map.current = null;
    };
  },[browse]);

  useEffect(() => {
    if (!engine) return;
    if (browse) {
      const prior = browseFit.current;
      if (prior?.engine===engine && prior.center===center && prior.radius===radius && prior.revision===areaRevision) return;
      browseFit.current={engine,center,radius,revision:areaRevision};
    }
    inputAt.current=0;
    map.current?.fit(pins.filter(({state}) => state!=="off").map(({provider}) => provider),center,radius);
  },[engine,pins,center,radius,browse,areaRevision]);
  useEffect(() => {
    if (!engine) return;
    const ordered = [...pins].sort((a,b) => Number(a.state!=="off")-Number(b.state!=="off") || Number(b.provider.id===selected)-Number(a.provider.id===selected));
    map.current?.markers(groupPins(ordered,zoom).map((members) => ({
      point:members[0].provider,
      node:priceNode(members,selected,() => {
        setOpen((prior) => prior?.source===pins && prior.members[0]===members[0] ? prior : {members,source:pins});
        setPosition(0);
        if (carousel.current) carousel.current.scrollLeft=0;
      }),
    })));
  },[engine,pins,zoom,selected]);
  useEffect(() => {
    host.current?.querySelectorAll<HTMLButtonElement>("button.map-price").forEach((button) => {
      const ids = button.dataset.providerIds?.split(" ");
      button.classList.toggle("is-selected",Boolean((highlighted&&ids?.includes(highlighted)) || (selected&&ids?.includes(selected))));
    });
  },[engine,pins,zoom,selected,highlighted]);

  const move = (by:number) => carousel.current?.scrollBy({
    left:by*(carousel.current.clientWidth+8),
    behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
  return <div className={`${className} price-map`} onKeyDown={(event) => {if (event.key==="Escape") setOpen(null);}}>
    <div className="map-host" ref={host} role="region" aria-label="Map of sample therapists" data-map-engine={engine ?? "loading"}/>
    {visible.length>0 && <section className="map-popup" aria-label="Therapists at this location">
      <div className="map-popup-top"><span>{visible.length===1 ? "Therapist preview" : `${position+1} of ${visible.length} nearby`}</span>
        {visible.length>1 && <><button type="button" aria-label="Previous therapist" disabled={position===0} onClick={() => move(-1)}><ChevronLeft size={16}/></button>
          <button type="button" aria-label="Next therapist" disabled={position===visible.length-1} onClick={() => move(1)}><ChevronRight size={16}/></button></>}
        <button type="button" aria-label="Close therapist preview" onClick={() => setOpen(null)}><X size={16}/></button></div>
      <div ref={carousel} className="map-carousel" onScroll={(event) => setPosition(Math.round(event.currentTarget.scrollLeft/(event.currentTarget.clientWidth+8)))}>
        {visible.map(({provider,state}) => {
          const info = profilePreviews ? profileDetails(provider) : null;
          return <article key={provider.id} className="map-card">
          <strong>{provider.name}, {provider.credential}</strong>
          <small>{provider.neighborhood} · {state==="network" ? "In network" : "Out of network"}</small>
          <span><b>${provider.fee}</b> est. per session · {provider.openingDays===null ? "No opening listed" : `Next opening in ${provider.openingDays} days`}</span>
          <small>{provider.specialties.join(" · ")}</small>
          {info && <><small className="map-review"><Star size={12} fill="currentColor"/> {info.rating.toFixed(1)} · {info.reviews} reviews</small>
            <small>{info.approvals} {info.approvals===1 ? "SCA" : "SCAs"} approved{info.lastApproved && ` · Last approved ${info.lastApproved}`}</small></>}
          {onSelect && <button type="button" className="subtle" onClick={() => {onSelect(provider.id);setOpen(null);}}>View match</button>}
        </article>;})}
      </div>
    </section>}
  </div>;
}
