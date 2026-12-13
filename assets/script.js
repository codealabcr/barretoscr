(() => {
  const track = (event, params) => {
    if (typeof window.gtag === "function") window.gtag("event", event, params);
  };

  // Parte de la página donde está el enlace (parámetro cta_section en GA4).
  const sectionOf = (a) => {
    if (a.closest("[data-fab]")) return "boton_flotante";
    if (a.closest("footer")) return "pie";
    if (a.closest("header.site-header")) return "menu";
    if (a.closest(".legal-page")) return "privacidad";
    if (a.closest(".hero")) return "hero";
    const section = a.closest("section[id]");
    return section ? section.id.replace(/-/g, "_") : "otra";
  };

  // Se escucha en el documento para incluir los enlaces que agrega el widget de Instagram.
  document.addEventListener("click", (e) => {
    const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
    if (!a) return;
    const href = a.href;
    const cta_section = sectionOf(a);

    if (href.includes("wa.me/")) {
      const card = a.querySelector("h4");
      const params = {
        link_text: (card || a).textContent.replace(/\s+/g, " ").trim().slice(0, 60) || "CTA",
        location: window.location.pathname,
        cta_section,
      };
      if (card) params.product_category = card.textContent.trim().toLowerCase();
      // El armador de «Cómo comprar» deja su selección en data-ga-*
      const { gaCategory, gaBrand, gaSize, gaBuyer } = a.dataset;
      if (gaCategory) params.product_category = gaCategory;
      if (gaBrand) params.product_brand = gaBrand;
      if (gaSize) params.product_size = gaSize;
      if (gaBuyer) params.buyer_type = gaBuyer;
      track("whatsapp_click", params);
    } else if (href.includes("instagram.com")) {
      track("social_click", { network: "instagram", cta_section });
    } else if (href.includes("tiktok.com")) {
      track("social_click", { network: "tiktok", cta_section });
    } else if (href.includes("facebook.com")) {
      track("social_click", { network: "facebook", cta_section });
    } else if (href.includes("waze.com")) {
      track("outbound_click", { destination: "waze", cta_section });
    } else if (href.includes("google.com/maps") || href.includes("maps.google")) {
      track("outbound_click", { destination: "google_maps", cta_section });
    } else if (href.startsWith("mailto:")) {
      track("email_click", { destination: href.slice(7), cta_section });
    } else if (href.startsWith("tel:")) {
      track("phone_click", { destination: href.slice(4), cta_section });
    }
  }, true);

  const yearEl = document.querySelector("[data-year]");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // El logo se recoge al hacer scroll o con el menú móvil abierto.
  const header = document.querySelector("[data-header]");
  const toggle = document.querySelector("[data-nav-toggle]");
  const mobileNav = document.getElementById("mobile-nav");
  const syncHeader = () => {
    if (!header) return;
    const scrolled = window.scrollY > 8;
    const menuOpen = !!mobileNav && !mobileNav.hidden;
    header.classList.toggle("is-compact", scrolled || menuOpen);
    header.style.boxShadow = scrolled ? "0 1px 0 rgba(26,23,20,0.06), 0 8px 28px rgba(26,23,20,0.04)" : "";
  };

  if (toggle && mobileNav) {
    const setMenu = (open) => {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
      mobileNav.hidden = !open;
      syncHeader();
    };
    toggle.addEventListener("click", () => setMenu(mobileNav.hidden));
    mobileNav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
  }

  window.addEventListener("scroll", syncHeader, { passive: true });
  syncHeader();

  // Arma el mensaje de WhatsApp con lo que la persona elige. Al abrir el chat, GA4 recibe
  // categoría, marca, talla y tipo de compra (la medición mejorada también registra el enlace).
  const builder = document.querySelector("[data-builder]");
  if (builder) {
    const pick = (name) => builder.querySelector(`[data-${name}]`);
    const producto = pick("producto");
    const marca = pick("marca");
    const talla = pick("talla");
    const tallaWrap = pick("talla-wrap");
    const punto = pick("punto");
    const tallaTexto = pick("talla-texto");
    const intro = pick("intro");
    const enviar = pick("enviar");
    const sinTalla = ["billeteras", "mantillones", "aperos", "accesorios"];

    // La talla es texto libre: a GA4 solo pasa si parece una talla.
    const tallaParaGa = (t) => {
      if (!t) return "";
      const n = t.toUpperCase().replace(/\s*(½|1\/2)$/, ".5").replace(",", ".").replace(/\s+/g, "");
      return /^(\d{1,2}(\.\d)?|\d{2}X\d{2}|X{0,3}[SL]|M|[2-5]XL)$/.test(n) ? n : "otra";
    };

    const armar = () => {
      const negocio = builder.querySelector('[name="para"]:checked').value === "negocio";
      tallaWrap.hidden = negocio || sinTalla.includes(producto.value);
      intro.textContent = negocio
        ? "Hola Barretos, tengo un negocio y busco al por mayor"
        : "Hola Barretos, busco";
      const t = tallaWrap.hidden ? "" : talla.value.trim();
      punto.textContent = t ? "," : ".";
      tallaTexto.textContent = t ? ` talla ${t}.` : "";
      const texto = `${intro.textContent} ${producto.value} de ${marca.value || "cualquier marca"}${punto.textContent}${tallaTexto.textContent} ¿Tienen?`;
      enviar.href = `https://wa.me/50688443180?text=${encodeURIComponent(texto)}`;
      enviar.dataset.gaCategory = producto.value;
      enviar.dataset.gaBrand = marca.value || "cualquiera";
      enviar.dataset.gaSize = tallaParaGa(t);
      enviar.dataset.gaBuyer = negocio ? "negocio" : "personal";
    };
    builder.addEventListener("input", armar);
    builder.addEventListener("input", () => track("whatsapp_builder_start", { cta_section: "como_comprar" }), { once: true });
    armar();
  }

  // El botón flotante sobra mientras hay otro botón de WhatsApp a la vista.
  const fab = document.querySelector("[data-fab]");
  const waButtons = document.querySelectorAll(".btn--wa");
  if (fab && waButtons.length && "IntersectionObserver" in window) {
    const visible = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
      fab.classList.toggle("is-redundant", visible.size > 0);
    }, { threshold: 0.6 });
    waButtons.forEach((b) => io.observe(b));
  }

  // Feed de Instagram: las fotos fijas se quitan solo cuando el widget de Elfsight ya pintó.
  const igWidget = document.querySelector("[data-ig-widget]");
  if (igWidget && "ResizeObserver" in window) {
    const ro = new ResizeObserver(() => {
      if (igWidget.offsetHeight < 120) return;
      ro.disconnect();
      document.querySelectorAll("[data-ig-fotos]").forEach((e) => { e.hidden = true; });
      document.querySelectorAll("[data-ig-vivo]").forEach((e) => { e.hidden = false; });
    });
    ro.observe(igWidget);
  }
})();
