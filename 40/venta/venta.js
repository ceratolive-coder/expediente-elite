/* Expediente 40 · página de venta
   Configura aquí los links de pago de Bold. Mientras estén vacíos, el botón
   de compra permanece deshabilitado. */

(function () {
  "use strict";

  const BOLD_LINKS = {
    base: "https://checkout.bold.co/payment/LNK_C3ORYYLJF1",       // COP 79.000  · Expediente 40
    protocol: "https://checkout.bold.co/payment/LNK_KVE9HBLFWB",   // COP 103.900 · Expediente 40 + Protocolo de Reenganche
    kit: "https://checkout.bold.co/payment/LNK_04DVBJIFR8",        // COP 103.900 · Expediente 40 + Kit de Campo
    both: "https://checkout.bold.co/payment/LNK_HZD8SGGS34"        // COP 118.900 · Expediente 40 + ambos add-ons (bundle)
  };

  const PRICES = {
    base: 79000,
    protocol: 24900,
    kit: 24900,
    bundle: 39900
  };

  const fmt = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
  const form = document.getElementById("checkout-form");
  const btn = document.getElementById("checkout-btn");
  const totalEl = document.getElementById("total-price");
  const protocolBox = document.getElementById("bump-protocol");
  const kitBox = document.getElementById("bump-kit");

  function selected() {
    const protocol = protocolBox.checked;
    const kit = kitBox.checked;
    let key = "base";
    let total = PRICES.base;
    if (protocol && kit) { key = "both"; total += PRICES.bundle; }
    else if (protocol) { key = "protocol"; total += PRICES.protocol; }
    else if (kit) { key = "kit"; total += PRICES.kit; }
    return { key, total, protocol, kit };
  }

  function update() {
    const s = selected();
    totalEl.textContent = fmt.format(s.total) + " COP";
    const link = BOLD_LINKS[s.key];
    if (link) {
      btn.disabled = false;
      btn.textContent = "Pagar con Bold · " + fmt.format(s.total);
    } else {
      btn.disabled = true;
      btn.textContent = "Pago con Bold · próximamente";
    }
  }

  form.addEventListener("change", update);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const { key } = selected();
    const link = BOLD_LINKS[key];
    if (link) window.location.href = link;
  });

  update();
})();
