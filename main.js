(() => {
	// mobile menu
	const burger = document.getElementById("burger");
	const links = document.getElementById("nav-links");
	if (burger && links) {
		burger.addEventListener("click", () => {
			const open = links.classList.toggle("open");
			burger.setAttribute("aria-expanded", String(open));
		});
		links.querySelectorAll("a").forEach(a => a.addEventListener("click", () => links.classList.remove("open")));
	}

	// reveal on scroll
	const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	const reveals = document.querySelectorAll("[data-reveal]");
	if (reduce || !("IntersectionObserver" in window)) {
		reveals.forEach(el => el.classList.add("in"));
	} else {
		const io = new IntersectionObserver(entries => {
			entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
		}, { threshold: 0.08, rootMargin: "0px 0px -6% 0px" });
		reveals.forEach(el => io.observe(el));
	}

	// videos: load and play only while on screen, pause when scrolled away (keeps page weight low)
	const vids = document.querySelectorAll("video[data-auto]");
	if (!("IntersectionObserver" in window)) {
		vids.forEach(v => { v.autoplay = true; v.load(); });
	} else {
		const vio = new IntersectionObserver(entries => {
			entries.forEach(e => {
				const v = e.target;
				if (e.isIntersecting) { if (!reduce) v.play().catch(() => {}); }
				else if (!v.paused) v.pause();
			});
		}, { threshold: 0.25 });
		vids.forEach(v => vio.observe(v));
	}

	// lightbox for galleries and zoomable screenshots
	const box = document.getElementById("lightbox");
	if (box) {
		const img = box.querySelector("img");
		document.addEventListener("click", e => {
			const t = e.target.closest("[data-full]");
			if (!t) return;
			img.src = t.getAttribute("data-full");
			img.alt = (t.querySelector("img") || {}).alt || "";
			box.classList.add("open");
		});
		box.addEventListener("click", () => box.classList.remove("open"));
		document.addEventListener("keydown", e => { if (e.key === "Escape") box.classList.remove("open"); });
	}
})();

// Slide mode for PPT: open index.html?slides, then print to PDF (1920×1080 pages) or screenshot each slide.
(() => {
	if (!new URLSearchParams(location.search).has("slides")) return;
	document.body.classList.add("slides");
	document.querySelectorAll("[data-reveal]").forEach(el => el.classList.add("in"));
	document.querySelectorAll("img[loading=lazy]").forEach(img => img.loading = "eager");
	document.querySelectorAll("video").forEach(v => v.removeAttribute("controls"));   // clean frames for PPT/PDF
	// on screen: fit each slide to the window width; when printing: exact 1920×1080
	const fit = () => document.body.style.setProperty("--slide-zoom", Math.min(1.2, (innerWidth - 20) / 1600));
	// ?slides&only=N shows just slide N (1-based) at exactly 1920×1080, for PPT screenshots
	const only = parseInt(new URLSearchParams(location.search).get("only"), 10);
	if (only > 0) {
		document.querySelectorAll(".slide").forEach((el, i) => { if (i !== only - 1) el.style.display = "none"; else el.style.margin = "0"; });
		document.body.style.margin = "0";
		document.body.style.setProperty("--slide-zoom", 1.2);
		document.querySelectorAll("video").forEach(v => { v.removeAttribute("src"); v.load(); });   // show the poster still
		return;
	}
	fit(); addEventListener("resize", fit);
	addEventListener("beforeprint", () => document.body.style.setProperty("--slide-zoom", 1.2));
	addEventListener("afterprint", fit);
	// flag any slide whose content does not fit (magenta outline, screen only)
	addEventListener("load", () => document.querySelectorAll(".slide > .wrap").forEach(w => {
		if (w.scrollHeight > w.parentElement.clientHeight - 60) w.parentElement.classList.add("over");
	}));
})();

// Fit mode (desktop): each .slide module is scaled to fill exactly one screen under the header,
// and scrolling snaps one whole module at a time. Small screens keep the normal flowing page.
(() => {
	if (document.body.classList.contains("slides")) return;
	const hdr = document.querySelector(".header");
	const apply = () => {
		const w = document.documentElement.clientWidth, on = w >= 1000 && innerHeight >= 560 && document.querySelector(".slide");
		document.body.classList.toggle("fit", !!on);
		document.documentElement.classList.toggle("fit-html", !!on);
		if (!on) return;
		const h = hdr ? hdr.offsetHeight : 0, avail = innerHeight - h;
		const z = Math.min(w / 1600, avail / 900);
		const s = document.body.style;
		s.setProperty("--fit-zoom", z);
		s.setProperty("--fit-w", (w / z) + "px");
		s.setProperty("--fit-h", (avail / z) + "px");
		document.documentElement.style.setProperty("--hdr", h + "px");
	};
	apply(); addEventListener("resize", apply);
	// scroll snapping can land the first view on the wrong module (e.g. the "Next" bar at the bottom) while the page
	// is still laying out: open at the top, or at the #hash module, until the visitor scrolls by themselves
	if (!document.body.classList.contains("fit")) return;
	if ("scrollRestoration" in history) history.scrollRestoration = "manual";
	let userMoved = false;
	["wheel", "touchstart", "keydown", "mousedown"].forEach(e => addEventListener(e, () => { userMoved = true; }, { once: true, passive: true }));
	const home = () => {
		if (userMoved) return;
		const t = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
		if (t) t.scrollIntoView({ block: "start" }); else scrollTo(0, 0);
	};
	home(); requestAnimationFrame(home);
	addEventListener("load", () => { home(); setTimeout(home, 300); });
})();

// Channel picture: Bilibili / YouTube tabs swap the screenshot and where it links to
document.querySelectorAll(".chan").forEach(chan => {
	const thumb = chan.querySelector(".thumb");
	chan.querySelectorAll(".chan-tabs button").forEach(btn => btn.addEventListener("click", () => {
		chan.querySelectorAll(".chan-tabs button").forEach(b => { b.classList.toggle("on", b === btn); b.setAttribute("aria-selected", b === btn); });
		thumb.style.backgroundImage = `url('${btn.dataset.img}')`;
		thumb.href = btn.dataset.href;
	}));
});

// Project + role tag: shown on every project slide (top right, beside the title) so screen recordings
// always carry the project name and my role. Not shown on home, background, contact or credits.
(() => {
	const page = (location.pathname.split("/").pop() || "index.html").replace(".html", "");
	const NV = "Nomenveil: Where Truth Rots", SS = "Second Skin · prototype (Godot 4)";
	const LEVEL = "Lead developer · level & puzzle design, Unity scripting";
	const TAGS = {
		nomenveil: { _: [NV, "Lead developer · concept, story, level design, programming"],
			"boss-mocap": [NV, "Game developer / combat designer · motion capture & animation"], credits: null },
		ml: { _: ["Go2 navigation · Excavator control · Open Duck Mini", "RL design & training · project lead on Open Duck Mini"] },
		other: { _: ["Hospital digital twin · Radar traffic UI · Content Authoring Studio", "Project lead on the twin · lead programmer on the radar UI · design & programming of the studio"],
			"robotics-iot": ["Care robot · IoT monitor · GPS / LiDAR robot", "Embedded software intern on the care robot · developer of the IoT monitor and the GPS / LiDAR robot"] },
	}[page];
	if (!TAGS) return;
	const tags = [];
	document.querySelectorAll(".slide").forEach(sl => {
		const t = sl.id in TAGS ? TAGS[sl.id] : TAGS._;
		const wrap = sl.querySelector(".ss-hero") || sl.querySelector(".wrap");
		if (!t || !wrap) return;
		const el = document.createElement("div");
		el.className = "proj-tag";
		el.innerHTML = `<div><span>Project:</span>${t[0]}</div><div><span>My role:</span>${t[1]}</div>`;
		// cover slides: the tag sits in the empty space under the intro text and buttons, in the normal flow
		if (wrap.matches(".ss-hero, .hero-game-inner")) { el.classList.add("cover"); wrap.appendChild(el); return; }
		// a head followed straight by a picture grid (World gallery): the tag takes the empty right side of the head,
		// in the normal flow, so it can never cover a picture and the slide's fit size counts it
		const head = wrap.querySelector(":scope > .section-head");
		if (head && head.children.length === 1 && head.nextElementSibling?.matches(".gallery")) { el.classList.add("inhead"); head.appendChild(el); return; }
		wrap.classList.add("has-proj-tag"); wrap.appendChild(el);
		const anchor = wrap.querySelector(".eyebrow, .status") || wrap.firstElementChild;
		tags.push([el, wrap, anchor]);
	});
	const topIn = (n, wrap) => { let y = 0; while (n && n !== wrap) { y += n.offsetTop; n = n.offsetParent; } return y; };
	const place = () => tags.forEach(([el, wrap, a]) => {
		// beside the title; where the head already has chips or notes on the right, sit just above them
		const side = wrap.querySelector(".board-head > :not(:first-child):not(.proj-tag)");
		el.style.top = (side ? topIn(side, wrap) - el.offsetHeight - 8 : Math.max(0, topIn(a, wrap) - 8)) + "px";
		// a long title would run under the box: lift the box above the eyebrow line instead
		const title = wrap.querySelector("h1, h2, h3");
		if (!side && title) {
			const r = document.createRange(); r.selectNodeContents(title);
			const t = r.getBoundingClientRect(), b = el.getBoundingClientRect();
			if (t.right > b.left - 12 && t.top < b.bottom && t.bottom > b.top) el.style.top = (topIn(a, wrap) - el.offsetHeight - 10) + "px";
		}
		// still on top of a card or column that starts at the top: move it above the whole slide content
		const hit = () => { const b = el.getBoundingClientRect();
			return [...wrap.querySelectorAll("p, li, h1, h2, h3, h4, img, video, .card, .pnl, .rcard")].some(n => {
				if (el.contains(n)) return false;
				let r = n.getBoundingClientRect();
				if (/^(P|LI|H\d)$/.test(n.tagName)) { const g = document.createRange(); g.selectNodeContents(n); r = g.getBoundingClientRect(); }
				return r.width && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top; }); };
		if (hit()) el.style.top = (-el.offsetHeight - 12) + "px";
		// no room above (it would leave the slide): sit right under the title instead
		const sl = wrap.closest(".slide");
		if (sl && title && el.getBoundingClientRect().top < sl.getBoundingClientRect().top + 4)
			el.style.top = (topIn(title, wrap) + title.offsetHeight + 6) + "px";
	});
	place(); addEventListener("load", place); addEventListener("resize", place);
})();
