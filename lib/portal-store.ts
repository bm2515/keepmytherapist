import { useMemo, useSyncExternalStore } from "react";
import type { PatientCase } from "./portal";

const key = "keep-my-therapist-demo-cases-v1";
const change = "keep-my-therapist-cases-updated";
let fallback: string | undefined;

function read() {
  if (fallback !== undefined) return fallback;
  try {return window.localStorage.getItem(key) ?? "[]";}
  catch {return "[]";}
}
function server() {return "[]";}
function subscribe(callback:()=>void) {
  window.addEventListener("storage",callback);
  window.addEventListener(change,callback);
  return () => {window.removeEventListener("storage",callback);window.removeEventListener(change,callback);};
}
function decode(raw:string):PatientCase[] {
  try {const list = JSON.parse(raw); return Array.isArray(list) ? list : [];}
  catch {return [];}
}
export function usePatientCases() {
  const raw = useSyncExternalStore(subscribe,read,server);
  return useMemo(() => decode(raw),[raw]);
}
export function updatePatientCases(action:(cases:PatientCase[])=>PatientCase[]) {
  const raw = JSON.stringify(action(decode(read())));
  try {window.localStorage.setItem(key,raw);fallback=undefined;}
  catch {fallback=raw;}
  window.dispatchEvent(new Event(change));
}
