// One interaction per page module, for the modules that have no dedicated script (gravity.js, shrine.js,
// reason.js, sstag.js, rewardlab.js, tour.js cover the rest). Off in ?slides (PDF/PPT mode).
// Everything that moves by itself stops as soon as the visitor hovers or clicks that module.
(() => {
	if (new URLSearchParams(location.search).has("slides")) return;
	const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
	const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

	// cycle(el, n, show, ms): calls show(i) in turn while el is on screen; hover/focus inside el holds it
	const cycle = (el, n, show, ms = 1800) => {
		if (!el || !n) return;
		let i = -1, timer = null, held = false;
		const tick = () => { if (!held) { i = (i + 1) % n; show(i); } };
		el.addEventListener("pointerenter", () => { held = true; });
		el.addEventListener("pointerleave", () => { held = false; });
		if (calm) { show(0); return; }
		new IntersectionObserver(es => {
			if (es[0].isIntersecting && !timer) { tick(); timer = setInterval(tick, ms); }
			else if (!es[0].isIntersecting && timer) { clearInterval(timer); timer = null; }
		}, { threshold: 0.35 }).observe(el);
		return { set: k => { i = k; show(k); } };
	};

	// ---- tilt: cards and media lean toward the mouse
	$$(".rcard, .project-media, .tile, .p-name").forEach(el => {
		el.classList.add("tilt");
		el.addEventListener("pointermove", e => {
			const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
			el.style.transform = `perspective(900px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg) translateY(-3px)`;
		});
		el.addEventListener("pointerleave", () => { el.style.transform = ""; });
	});

	// ---- Nomenveil cover: the key art drifts with the mouse
	const heroBg = $(".hero-game .hero-bg");
	if (heroBg && !calm) {
		const hero = heroBg.closest(".hero-game");
		hero.addEventListener("pointermove", e => {
			const r = hero.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
			heroBg.style.transform = `scale(1.06) translate(${-x * 22}px, ${-y * 14}px)`;
		});
		hero.addEventListener("pointerleave", () => { heroBg.style.transform = ""; });
	}

	// ---- World gallery: every picture stays fully visible with its name; one at a time slowly pushes in (gold frame)
	const gal = $(".gallery");
	if (gal) {
		const btns = $$("button", gal);
		gal.classList.add("gl-live");
		btns.forEach(b => { const s = document.createElement("span"); s.className = "gl-name"; s.textContent = b.querySelector("img")?.alt || ""; b.appendChild(s); });
		const lit = k => btns.forEach((b, j) => b.classList.toggle("lit", j === k));
		btns.forEach((b, k) => b.addEventListener("pointerenter", () => lit(k)));
		cycle(gal, btns.length, lit, 1600);
	}

	// ---- Small Shrine overview: points of interest on the design scene
	const ov = $("#shrine-overview figure");
	if (ov) {
		const img = $("img", ov);
		const POI = [
			[10.6, 70.6, "Witness cage", "The dead witness speaks only at night."],
			[23.4, 78.5, "Player · 1.7 m", "Scale reference for the whole hall."],
			[26.0, 80.5, "Lectern", "Only here can the book be read."],
			[56.0, 58.0, "Eight trial cages", "A to H, each at one of three heights."],
			[73.1, 66.5, "Wall relief", "The carved target heights."],
			[69.6, 81.0, "Four steles", "Stone · Child · Serpent · Sword."],
		];
		const layer = document.createElement("div"); layer.className = "poi-layer"; ov.appendChild(layer);
		const pts = POI.map(([x, y, t, d]) => {
			const p = document.createElement("button"); p.type = "button"; p.className = "poi";
			p.dataset.x = x; p.dataset.y = y;
			p.innerHTML = `<i></i><span><b>${t}</b>${d}</span>`;
			p.setAttribute("aria-label", t + ": " + d);
			layer.appendChild(p); return p;
		});
		const place = () => {   // the image is object-fit: cover, so map percentages through the crop
			const bw = img.clientWidth, bh = img.clientHeight, iw = img.naturalWidth || 1920, ih = img.naturalHeight || 756;
			const s = Math.max(bw / iw, bh / ih), ox = (bw - iw * s) / 2, oy = (bh - ih * s) / 2;
			layer.style.width = bw + "px"; layer.style.height = bh + "px";
			pts.forEach(p => { p.style.left = ox + p.dataset.x / 100 * iw * s + "px"; p.style.top = oy + p.dataset.y / 100 * ih * s + "px"; p.classList.toggle("left", p.dataset.x > 60); });
		};
		img.complete ? place() : img.addEventListener("load", place);
		new ResizeObserver(place).observe(img);
		const show = k => pts.forEach((p, j) => p.classList.toggle("on", j === k));
		pts.forEach((p, k) => { p.addEventListener("pointerenter", () => show(k)); p.addEventListener("focus", () => show(k)); });
		cycle(ov, pts.length, show, 2200);
	}

	// ---- Small Shrine clues: each clue lights the clip it belongs to
	const clues = $("#shrine .board.clues");
	if (clues) {
		const figs = $$("figure", clues), items = $$(".rule-list li", clues), steles = $$(".steles-story li", clues);
		const MAP = [0, 0, 1, 2];   // witness → book clip, lectern → book clip, wall → wall clip, steles → stele clip
		const all = [...items.map((li, i) => [li, MAP[i]]), ...steles.map(li => [li, 2])];
		const show = k => {
			const [li, f] = all[k];
			all.forEach(([x]) => x.classList.toggle("lk-on", x === li));
			figs.forEach((fg, j) => fg.classList.toggle("lk-on", j === f));
			clues.classList.add("lk-live");
		};
		all.forEach(([li], k) => li.addEventListener("pointerenter", () => show(k)));
		cycle(clues, all.length, show, 2000);
	}

	// ---- Small Shrine loop: walk the core loop, repeating 03-04 like the puzzle does
	const sl = $("#shrine-loop .flow.loop");
	if (sl) {
		const nodes = $$(".node", sl), ORDER = [0, 1, 2, 3, 2, 3, 2, 3, 4];
		const rep = $(".repeat", sl);
		cycle(sl, ORDER.length, k => {
			nodes.forEach((n, j) => n.classList.toggle("lp-on", j === ORDER[k]));
			rep?.classList.toggle("lp-rep", ORDER[k] === 2 || ORDER[k] === 3);
		}, 1100);
		nodes.forEach((n, j) => n.addEventListener("pointerenter", () => nodes.forEach((m, q) => m.classList.toggle("lp-on", q === j))));
	}

	// ---- Second Skin cover: the title decodes like a terminal
	const ssTitle = $(".ss-hero h1");
	if (ssTitle && !calm) {
		const parts = $$(":scope > span", ssTitle), first = ssTitle.firstChild;
		const runs = [[first, first.textContent], ...parts.map(p => [p.firstChild, p.textContent])].filter(r => r[0]);
		const GL = "▓▒░#@%&$/\\<>";
		const decode = () => {
			const t0 = performance.now();
			const f = now => {
				const k = Math.min(1, (now - t0) / 900);
				runs.forEach(([node, txt]) => { node.textContent = [...txt].map((c, i) => c === " " || i / txt.length < k ? c : GL[(Math.random() * GL.length) | 0]).join(""); });
				if (k < 1) requestAnimationFrame(f);
			};
			requestAnimationFrame(f);
		};
		new IntersectionObserver((es, io) => { if (es[0].isIntersecting) { io.disconnect(); decode(); } }, { threshold: .5 }).observe(ssTitle);
		ssTitle.addEventListener("pointerenter", decode);
	}

	// ---- Second Skin idea: what the player adds, sorted onto two sides of the line
	const ideaCard = $("#idea .card");
	if (ideaCard) {
		const L = ["Repair", "Cleaning", "Better photos", "Timing", "Verification"], R = ["Identity", "Tragedy", "Rumour", "Anomaly"];
		const w = document.createElement("div"); w.className = "sort";
		w.innerHTML = `<div class="sort-col"><span class="sort-h">Ordinary commerce</span>${L.map(t => `<span class="chip">${t}</span>`).join("")}</div><div class="sort-line" aria-hidden="true"></div><div class="sort-col r"><span class="sort-h">Trading in people</span>${R.map(t => `<span class="chip">${t}</span>`).join("")}</div>`;
		ideaCard.appendChild(w);
		const chips = $$(".chip", w);
		chips.forEach((c, i) => c.style.setProperty("--d", (i * .12) + "s"));
		const run = () => { w.classList.remove("in"); void w.offsetWidth; w.classList.add("in"); };
		// burn-after-reading: each keyword in the text catches fire in turn and is left glowing (commerce teal,
		// trading-in-people ember red); its chip below lights with it. Text stays readable the whole time.
		const para = [...ideaCard.querySelectorAll("p")].find(x => /ordinary commerce/i.test(x.textContent));
		const KW = [...L.map(t => [t, "c"]), ...R.map(t => [t, "p"])];
		const kws = [];
		if (para) KW.forEach(([t, side]) => {
			const walker = document.createTreeWalker(para, NodeFilter.SHOW_TEXT);
			for (let n; (n = walker.nextNode());) {
				const i = n.textContent.toLowerCase().indexOf(t.toLowerCase()); if (i < 0) continue;
				const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + t.length);
				const sp = document.createElement("span"); sp.className = "kw " + side; r.surroundContents(sp);
				kws.push([sp, chips.find(c => c.textContent === t)]); break;
			}
		});
		let burnT = [];
		const spark = el => { for (let k = 0; k < 7; k++) { const s = document.createElement("i"); s.className = "kw-spark";
			s.style.left = (10 + Math.random() * 80) + "%"; s.style.setProperty("--sx", (Math.random() * 30 - 15) + "px"); s.style.animationDelay = (Math.random() * .35) + "s";
			el.appendChild(s); setTimeout(() => s.remove(), 1400); } };
		const burn = () => {
			burnT.forEach(clearTimeout); burnT = [];
			kws.forEach(([k, c]) => { k.classList.remove("burn", "lit"); c?.classList.remove("ignite", "lit"); });
			kws.forEach(([k, c], i) => burnT.push(setTimeout(() => {
				k.classList.add("burn"); c?.classList.add("ignite"); if (!calm) spark(k);
				burnT.push(setTimeout(() => { k.classList.add("lit"); c?.classList.remove("ignite"); c?.classList.add("lit"); }, 1000));
			}, 700 + i * 420)));
		};
		new IntersectionObserver(es => { if (es[0].isIntersecting) { run(); burn(); } }, { threshold: .5 }).observe(w);
		w.addEventListener("click", () => { run(); burn(); });
		para?.addEventListener("click", burn);
	}

	// ---- chains (item provenance, story data): the line being "passed on" lights up, one after another
	$$(".chain").forEach(ch => {
		const lines = ch.textContent.split("\n");
		ch.innerHTML = lines.map(l => `<span class="cl-ln">${l.replace(/&/g, "&amp;").replace(/</g, "&lt;") || " "}</span>`).join("\n");
		const spans = $$(".cl-ln", ch);
		cycle(ch.closest(".card") || ch, spans.length, k => spans.forEach((s, j) => { s.classList.toggle("on", j === k); s.classList.toggle("past", j < k); }), 900);
	});

	// ---- Second Skin "Five layers": one layer at a time
	$$("#systems .card").forEach(card => {
		const lis = $$(".ticks li", card); if (lis.length !== 5) return;
		cycle(card, 5, k => lis.forEach((li, j) => li.classList.toggle("ly-on", j === k)), 1500);
	});

	// ---- story arcs: the steps of a clip, each with a filling progress bar; click one to stay on it
	$$("ol.arc-steps").forEach(ol => {
		const lis = $$("li", ol);
		cycle(ol.closest(".pnl"), lis.length, k => lis.forEach((li, j) => { li.classList.toggle("as-on", j === k); li.classList.toggle("as-past", j < k); }), 2400);
		lis.forEach(li => li.addEventListener("pointerenter", () => lis.forEach(x => { x.classList.toggle("as-on", x === li); x.classList.remove("as-past"); })));
	});

	// ---- iteration: the versions build up one by one, like commits landing
	const vers = $("ul.versions");
	if (vers) {
		const lis = $$("li", vers);
		cycle(vers, lis.length + 1, k => lis.forEach((li, j) => { li.classList.toggle("vr-on", j === k); li.classList.toggle("vr-done", j < k); }), 1400);
		lis.forEach(li => li.addEventListener("pointerenter", () => lis.forEach(x => { x.classList.toggle("vr-on", x === li); x.classList.remove("vr-done"); })));
	}

	// ---- shelved: an ON HOLD stamp lands on the title
	const shelvedTitle = $("#shelved .section-title");
	if (shelvedTitle) {
		const st = document.createElement("span"); st.className = "stamp"; st.textContent = "On hold"; st.setAttribute("aria-hidden", "true");
		shelvedTitle.appendChild(st);
		new IntersectionObserver(es => { if (es[0].isIntersecting) { st.classList.remove("in"); void st.offsetWidth; st.classList.add("in"); } }, { threshold: .6 }).observe(shelvedTitle);
	}

	// ---- contact: buttons lean toward the cursor
	$$("#contact .btn, .contact .btn").forEach(b => {
		b.classList.add("magnet");
		b.addEventListener("pointermove", e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .25}px, ${(e.clientY - r.top - r.height / 2) * .35}px)`; });
		b.addEventListener("pointerleave", () => { b.style.transform = ""; });
	});
	// ---- Nomenveil dungeon area: each reading-order step lights its rooms, doors, routes and markers on the map
	const dgn = $(".dgn");
	if (dgn) {
		const steps = $$(".dg-steps li", dgn), parts = $$(".dg-map [data-s]", dgn);
		const show = i => {
			steps.forEach((li, k) => li.classList.toggle("on", k === i));
			parts.forEach(p => p.classList.toggle("on", p.dataset.s.split(" ").includes(String(i + 1))));
		};
		const c = cycle(dgn, steps.length, show, 2600);
		steps.forEach((li, k) => li.addEventListener("click", () => (c ? c.set(k) : show(k))));
		const wrap = $(".dg-wrap", dgn);
		wrap.addEventListener("click", () => wrap.classList.toggle("big"));
		addEventListener("keydown", e => { if (e.key === "Escape") wrap.classList.remove("big"); });
	}
})();
