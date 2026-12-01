"use client";

import { CheckoutEventNames, initializePaddle, type Paddle } from "@paddle/paddle-js";
import { paddleEnvironment } from "./paddle";

// Paddle.js in the browser: loaded once, on the first checkout. The checkout opens as an overlay on our
// page; the plan itself changes when Paddle's notification reaches /api/paddle/webhook.

let paddle: Promise<Paddle | undefined> | null = null;
let onCompleted: (() => void) | null = null;

const loadPaddle = () => {
  paddle ??= initializePaddle({
    environment: paddleEnvironment(),
    token: process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN ?? "",
    eventCallback: (event) => {
      if (event.name === CheckoutEventNames.CHECKOUT_COMPLETED) onCompleted?.();
    },
  });
  return paddle;
};

export async function openPaddleCheckout({
  priceId,
  email,
  userId,
  completed,
}: {
  priceId: string;
  email: string | null;
  userId: string;
  completed: () => void;
}) {
  const instance = await loadPaddle();
  if (!instance) throw new Error("Paddle did not load");
  onCompleted = completed;
  instance.Checkout.open({
    items: [{ priceId, quantity: 1 }],
    ...(email ? { customer: { email } } : {}),
    // Copied by Paddle onto the subscription: how the notification knows whose plan to change.
    customData: { user_id: userId },
    // The site's own theme (dark unless the person chose light); no discount codes until we have some.
    settings: {
      theme: document.documentElement.dataset.theme === "light" ? "light" : "dark",
      showAddDiscounts: false,
    },
  });
}
