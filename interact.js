// Basic interactions on every page (off in ?slides, the PDF/PPT mode):
//  - lantern spotlight: cards and panels light up where the mouse is
//  - numbers count up when they come on screen (2.5M+, ~30k, ...)
//  - Narrative: hours played become bars that grow; Home: the career timeline steps in one line at a time
//  - Second Skin: the core loop (Buy → Know → Alter → Sell → Consequence) lights up step by step
(() => {
	if (new URLSearchParams(location.search).has("slides")) return;
	const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
	const onView = (els, fn, threshold = 0.35) => {
		const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); fn(e.target); } }), { threshold });
		els.forEach(el => io.observe(el));
	};

	// lantern spotlight
	const SPOT = ".card, .rcard, .panel, .tile, .pnl:not(.pic), .loop .step, .flow .node, .next-link, .rl-lab";
	document.addEventListener("pointermove", e => {
		const el = e.target.closest?.(SPOT);
		if (!el) return;
		if (el.dataset.spot === undefined) el.dataset.spot = getComputedStyle(el).backgroundImage === "none" ? "1" : "0";   // keep panels that have their own picture
		if (el.dataset.spot === "0") return;
		const r = el.getBoundingClientRect(), k = el.offsetWidth / r.width || 1;
		el.style.setProperty("--mx", (e.clientX - r.left) * k + "px");
		el.style.setProperty("--my", (e.clientY - r.top) * k + "px");
		el.classList.add("spot");
	}, { passive: true });
	document.addEventListener("pointerout", e => {
		const el = e.target.closest?.(SPOT);
		if (el && !el.contains(e.relatedTarget)) el.classList.remove("spot");
	});

	// count-up numbers: only the leading number of a .big value; words like ICECC are left alone
	const bigs = [...document.querySelectorAll(".big")].filter(b => /^\s*~?\d/.test(b.firstChild?.textContent || ""));
	if (!calm) onView(bigs, b => {
		const node = b.firstChild, raw = node.textContent, m = raw.match(/^(\s*~?)(\d+(?:\.\d+)?)(.*)$/s);
		if (!m) return;
		const to = parseFloat(m[2]), dec = (m[2].split(".")[1] || "").length, t0 = performance.now(), d = 1300;
		const f = now => {
			const k = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - k, 3);
			node.textContent = m[1] + (to * e).toFixed(dec) + m[3];
			if (k < 1) requestAnimationFrame(f); else node.textContent = raw;
		};
		node.textContent = m[1] + (0).toFixed(dec) + m[3];
		requestAnimationFrame(f);
	}, 0.5);

	// Narrative: hours played as bars (relative to the longest in the same list)
	document.querySelectorAll("ul.playlist").forEach(ul => {
		const items = [...ul.querySelectorAll("li")].map(li => [li, parseFloat(li.querySelector("b")?.textContent) || 0]);
		const max = Math.max(...items.map(i => i[1])) || 1;
		items.forEach(([li, h]) => { li.classList.add("hb"); li.style.setProperty("--w", (h / max * 100).toFixed(1) + "%"); });
	});
	onView([...document.querySelectorAll("ul.playlist")], ul => ul.classList.add("hb-in"), 0.3);

	// Home: the timeline steps in, one line after another
	const tl = document.querySelector(".timeline");
	if (tl && !calm) {
		tl.classList.add("tl-live");
		tl.querySelectorAll("li").forEach((li, i) => li.style.setProperty("--d", i * 0.16 + "s"));
		onView([tl], t => t.classList.add("tl-in"), 0.2);
	}

	// Second Skin: the core loop lights up step by step while on screen; hovering a step holds it
	const loop = document.querySelector(".loop");
	if (loop && !calm) {
		const steps = [...loop.querySelectorAll(".step")];
		let i = -1, timer = null, held = false;
		const go = k => steps.forEach((s, j) => s.classList.toggle("lp-on", j === k));
		steps.forEach((s, k) => { s.addEventListener("mouseenter", () => { held = true; go(k); }); s.addEventListener("mouseleave", () => { held = false; }); });
		new IntersectionObserver(es => {
			if (es[0].isIntersecting && !timer) timer = setInterval(() => { if (!held) { i = (i + 1) % steps.length; go(i); } }, 1400);
			else if (!es[0].isIntersecting && timer) { clearInterval(timer); timer = null; }
		}, { threshold: 0.5 }).observe(loop);
	}
})();
