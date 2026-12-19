/**
 * @fileoverview Lazy loader and modal checkout wrapper for the Cashfree v3 JS SDK.
 * Avoids loading Cashfree's external script until a payment flow actually starts,
 * and normalizes checkout outcomes into `{ status, error?, paymentDetails? }`.
 */

// Singleton in-flight promise so concurrent calls share one <script> injection.
let cashfreePromise = null;

/**
 * Dynamically injects the Cashfree v3 browser SDK script and resolves to `window.Cashfree`.
 * Returns `null` during SSR/non-browser execution or if the script fails to load,
 * clearing the cached promise on error so a later retry can attempt loading again.
 */
export function loadCashfreeScript() {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window.Cashfree) return Promise.resolve(window.Cashfree);

  if (cashfreePromise) return cashfreePromise;

  cashfreePromise = new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://sdk.cashfree.com/js/v3/cashfree.js";
    script.async = true;
    script.onload = () => {
      resolve(window.Cashfree);
    };
    script.onerror = () => {
      cashfreePromise = null;
      resolve(null);
    };
    document.body.appendChild(script);
  });

  return cashfreePromise;
}

/**
 * Opens Cashfree's modal checkout for the provided `paymentSessionId`.
 * Any `mode` value other than `"production"` defaults to `"sandbox"`.
 * Invokes `onSuccess` / `onFailure` callbacks when provided and returns a normalized status object;
 * resolves to `{ status: "pending" }` when the modal closes without details or error.
 */
export async function openCashfreeCheckout({
  paymentSessionId,
  mode = "sandbox",
  onSuccess,
  onFailure,
}) {
  const CashfreeConstructor = await loadCashfreeScript();
  if (!CashfreeConstructor) {
    throw new Error("Failed to load Cashfree payment SDK");
  }

  const cashfree = CashfreeConstructor({
    mode: mode === "production" ? "production" : "sandbox",
  });

  return cashfree
    .checkout({
      paymentSessionId,
      redirectTarget: "_modal",
    })
    .then((result) => {
      if (result.error) {
        if (onFailure) onFailure(result.error);
        return { status: "error", error: result.error };
      }
      if (result.paymentDetails) {
        if (onSuccess) onSuccess(result.paymentDetails);
        return { status: "success", paymentDetails: result.paymentDetails };
      }
      return { status: "pending" };
    });
}
