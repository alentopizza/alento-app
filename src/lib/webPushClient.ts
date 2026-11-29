"use client";

export type WebPushCapability =
  | "loading"
  | "unsupported"
  | "unconfigured"
  | "denied"
  | "off"
  | "on";

export function webPushSupported() {
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function applicationServerKey(value: string) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);

  for (let index = 0; index < raw.length; index += 1) {
    output[index] = raw.charCodeAt(index);
  }

  return output;
}

function subscriptionUsesPublicKey(
  subscription: PushSubscription,
  publicKey: string,
) {
  const currentKey = subscription.options.applicationServerKey;
  if (!currentKey) return true;

  const current = new Uint8Array(currentKey);
  const expected = applicationServerKey(publicKey);

  if (current.length !== expected.length) return false;

  for (let index = 0; index < current.length; index += 1) {
    if (current[index] !== expected[index]) return false;
  }

  return true;
}

async function removeStoredSubscription(
  endpoint: string,
  subscription: PushSubscription,
) {
  await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "unsubscribe",
      endpoint: subscription.endpoint,
      subscription: subscription.toJSON(),
    }),
  }).catch(() => undefined);
}

type CustomerConsent = { trackingToken?: string; marketingOptIn?: boolean };

async function syncSubscription(
  endpoint: string,
  subscription: PushSubscription,
  consent?: CustomerConsent,
) {
  const payload = subscription.toJSON();
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "subscribe",
      subscription: payload,
      ...(consent ? { ...consent, explicitConsent: true } : {}),
    }),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(
      body.error || "No fue posible sincronizar este dispositivo.",
    );
  }
}

export async function getWebPushRegistration() {
  if (!("serviceWorker" in navigator)) {
    throw new Error("Este navegador no soporta service workers.");
  }

  return navigator.serviceWorker.ready;
}

export async function loadWebPushState(endpoint: string) {
  if (!webPushSupported()) {
    return {
      state: "unsupported" as const,
      publicKey: "",
    };
  }

  const response = await fetch(endpoint, { cache: "no-store" });
  const body = await response.json();

  if (!response.ok) {
    throw new Error(
      body.error || "No fue posible consultar las notificaciones.",
    );
  }

  if (!body.configured || !body.publicKey) {
    return {
      state: "unconfigured" as const,
      publicKey: "",
    };
  }

  const registration = await getWebPushRegistration();
  const subscription =
    await registration.pushManager.getSubscription();
  const publicKey = String(body.publicKey);

  if (Notification.permission === "denied") {
    return {
      state: "denied" as const,
      publicKey,
    };
  }

  if (
    subscription &&
    !subscriptionUsesPublicKey(subscription, publicKey)
  ) {
    return {
      state: "off" as const,
      publicKey,
      staffSession: Boolean(body.staffSession),
    };
  }

  if (subscription && Notification.permission === "granted" && endpoint.includes("scope=staff")) {
    await syncSubscription(endpoint, subscription).catch(
      () => undefined,
    );
  }

  return {
    state: subscription ? ("on" as const) : ("off" as const),
    publicKey,
    staffSession: Boolean(body.staffSession),
  };
}

export async function enableWebPush(
  endpoint: string,
  publicKey: string,
  consent?: CustomerConsent,
) {
  const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();

  if (permission !== "granted") {
    return {
      enabled: false,
      denied: permission === "denied",
    };
  }

  const registration = await getWebPushRegistration();
  let subscription =
    await registration.pushManager.getSubscription();

  if (
    subscription &&
    !subscriptionUsesPublicKey(subscription, publicKey)
  ) {
    await removeStoredSubscription(endpoint, subscription);
    await subscription.unsubscribe().catch(() => undefined);
    subscription = null;
  }

  const created = !subscription;
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey(publicKey),
    });
  }

  try {
    await syncSubscription(endpoint, subscription, consent);
  } catch (error) {
    if (created) await subscription.unsubscribe().catch(() => undefined);
    throw error;
  }

  return { enabled: true, denied: false };
}

export async function disableWebPush(endpoint: string) {
  const registration = await getWebPushRegistration();
  const subscription =
    await registration.pushManager.getSubscription();

  if (!subscription) return;

  await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "unsubscribe",
      endpoint: subscription.endpoint,
      subscription: subscription.toJSON(),
    }),
  });

  await subscription.unsubscribe();
}


export async function detachWebPushScope(endpoint: string) {
  if (!webPushSupported()) return;

  const registration = await getWebPushRegistration();
  const subscription =
    await registration.pushManager.getSubscription();

  if (!subscription) return;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "unsubscribe",
      endpoint: subscription.endpoint,
      subscription: subscription.toJSON(),
    }),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(
      body.error || "No fue posible desvincular este dispositivo.",
    );
  }
}

export type CustomerPushPreferences = { active: boolean; accountActive: boolean; orderActive: boolean; marketingOptIn: boolean; internalDevice: boolean };

export async function loadCustomerPushPreferences(trackingToken?: string): Promise<CustomerPushPreferences> {
  const empty = { active: false, accountActive: false, orderActive: false, marketingOptIn: false, internalDevice: false };
  if (!webPushSupported()) return empty;
  const registration = await getWebPushRegistration();
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription || Notification.permission !== "granted") return empty;
  const response = await fetch("/api/push?scope=customer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "customer-preferences", subscription: subscription.toJSON(), trackingToken }) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "No fue posible consultar tus preferencias.");
  return data;
}

export async function disableCustomerPushScope() {
  const registration = await getWebPushRegistration();
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;
  // No anular la suscripción del navegador: puede conservar un permiso Staff.
  const response = await fetch("/api/push?scope=customer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "unsubscribe", endpoint: subscription.endpoint, subscription: subscription.toJSON() }) });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || "No fue posible desactivar los avisos.");
  }
}
