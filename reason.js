// Boss slide: "reason and friendship" becomes a slider from Friend to Frenzy. Moving it right changes the story
// line under it and drives the in-game boss clip: faster, redder, shaking. Text stays readable at every point.
// Plays by itself (sweep to frenzy and back) while on screen, until the visitor touches it. Off in ?slides.
(() => {
	if (new URLSearchParams(location.search).has("slides")) return;
	const sec = document.getElementById("boss-mocap");
	const head = [...(sec?.querySelectorAll(".tag-inline") || [])].find(t => /reason and friendship/i.test(t.textContent));
	const para = head?.nextElementSibling;
	const vidFig = sec?.querySelector('video[src*="boss_room"]')?.closest("figure");
	if (!head || !para || para.tagName !== "P" || !vidFig) return;
	const vid = vidFig.querySelector("video");

	const LINES = [
		"He knew the player. They were close, even friends.",
		"A mysterious force reaches into his mind.",
		"His reason slips away.",
		"Frenzy. He fights the one he used to trust.",
	];
	const box = document.createElement("div");
	box.className = "rs-box";
	box.innerHTML = `<p class="rs-intro">This level started as a story about friendship. Drag from friend to frenzy:</p>
<div class="rs-row"><span class="rs-end">Friend</span><input type="range" min="0" max="100" value="0" aria-label="From friend to frenzy"><span class="rs-end red">Frenzy</span></div>
<p class="rs-line" aria-live="polite"><span class="rs-txt"></span><span class="rs-ghost" aria-hidden="true"></span></p>`;
	para.replaceWith(box);
	vidFig.classList.add("rs-target");
	const range = box.querySelector("input"), txt = box.querySelector(".rs-txt"), ghost = box.querySelector(".rs-ghost");

	let stage = -1;
	const set = v => {   // v: 0..1
		range.value = Math.round(v * 100);
		const s = Math.min(LINES.length - 1, Math.floor(v * LINES.length));
		if (s !== stage) { stage = s; txt.textContent = ghost.textContent = LINES[s]; box.classList.remove("rs-swap"); void box.offsetWidth; box.classList.add("rs-swap"); }
		const amp = Math.max(0, (v - .45) / .55);
		for (const el of [box, vidFig]) { el.style.setProperty("--mad", v.toFixed(3)); el.style.setProperty("--amp", amp.toFixed(3)); }
		box.classList.toggle("rs-hot", v > .7);
		vidFig.classList.toggle("rs-hot", v > .45);
		if (vid && !vid.paused) vid.playbackRate = 1 + .6 * v;
	};

	let touched = false, raf = 0, visible = false;
	range.addEventListener("input", () => { touched = true; cancelAnimationFrame(raf); set(range.value / 100); });
	// autoplay: 8 s up to frenzy, hold 2 s, 3 s back, hold 1.5 s
	const loop = t0 => now => {
		if (touched || !visible) return;
		const t = ((now - t0) / 1000) % 14.5;
		const v = t < 8 ? t / 8 : t < 10 ? 1 : t < 13 ? 1 - (t - 10) / 3 : 0;
		set(v * v * (3 - 2 * v));
		raf = requestAnimationFrame(loop(t0));
	};
	set(0);
	if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
		new IntersectionObserver(es => {
			visible = es[0].isIntersecting;
			cancelAnimationFrame(raf);
			if (visible && !touched) raf = requestAnimationFrame(now => requestAnimationFrame(loop(now)));
		}, { threshold: 0.4 }).observe(box);
})();
