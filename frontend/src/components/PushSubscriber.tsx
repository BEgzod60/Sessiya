"use client";

import { useEffect } from "react";
import { api } from "@/lib/api";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushSubscriber() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return;

    let cancelled = false;

    const subscribe = async () => {
      try {
        const reg = await navigator.serviceWorker.ready;
        const { publicKey } = await api.getVapidPublicKey();
        if (!publicKey) return;

        let sub = await reg.pushManager.getSubscription();
        if (!sub) {
          const permission = await Notification.requestPermission();
          if (permission !== "granted") return;
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
          });
        } else if (Notification.permission !== "granted") {
          return;
        }

        if (cancelled) return;
        const json = sub.toJSON() as { endpoint: string; keys?: { p256dh?: string; auth?: string } };
        if (json.endpoint && json.keys?.p256dh && json.keys?.auth) {
          await api.subscribePush(json.endpoint, json.keys.p256dh, json.keys.auth);
        }
      } catch (e) {
        // Silent: push is optional
      }
    };

    // Delay to avoid blocking initial render
    const t = setTimeout(subscribe, 2000);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, []);

  return null;
}