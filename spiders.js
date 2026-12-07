// Nomenveil page: procedural spiders crawl over the page (like the wall spiders in the game).
// Each leg is a two-bone IK chain whose foot stays planted until the body moves too far, then steps
// (alternating tetrapod gait). They wander, pause, and scatter away from the mouse cursor.
// They only appear when the page opens: after about 4 seconds they crawl off screen and are gone.
(() => {
	if (new URLSearchParams(location.search).has("slides")) return;
	if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

	const cv = document.createElement("canvas");
	cv.className = "spider-layer";
	cv.setAttribute("aria-hidden", "true");
	document.body.appendChild(cv);
	const ctx = cv.getContext("2d");
	let W = 0, H = 0, dpr = 1;
	const resize = () => {
		dpr = Math.min(2, devicePixelRatio || 1);
		W = innerWidth; H = innerHeight;
		cv.width = W * dpr; cv.height = H * dpr;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	};
	resize(); addEventListener("resize", resize);

	const mouse = { x: -1e4, y: -1e4, t: 0 };
	addEventListener("pointermove", e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = performance.now(); });
	addEventListener("pointerleave", () => { mouse.x = mouse.y = -1e4; });
	addEventListener("pointerdown", e => {
		// a click near a spider startles every spider close by
		for (const s of spiders) if (Math.hypot(s.x - e.clientX, s.y - e.clientY) < 260) s.panic = 1.6;
	});

	const rnd = (a, b) => a + Math.random() * (b - a);
	const HIP = [0.5, 1.1, 1.85, 2.5];        // leg fan, radians from the heading, per side
	const REACH = [1.55, 1.3, 1.2, 1.45];        // rest distance of each foot (× size)

	// pick a wander target: mostly the page margins, sometimes across the content
	const pickTarget = s => {
		const m = Math.min(220, W * 0.14);
		if (Math.random() < 0.7) {
			s.tx = Math.random() < 0.5 ? rnd(10, m) : rnd(W - m, W - 10);
			s.ty = rnd(60, H - 20);
		} else { s.tx = rnd(40, W - 40); s.ty = rnd(80, H - 40); }
	};

	const makeSpider = (size, fromEdge) => {
		const s = { size, x: 0, y: 0, a: 0, v: 0, panic: 0, pause: rnd(0, 1.5), legs: [], phase: 0, tx: 0, ty: 0, gone: false };
		if (fromEdge) {
			const side = Math.floor(rnd(0, 4));
			s.x = side === 0 ? -40 : side === 1 ? W + 40 : rnd(0, W);
			s.y = side === 2 ? H + 40 : side === 3 ? 30 : rnd(80, H);
		} else { s.x = rnd(20, W - 20); s.y = rnd(80, H - 20); }
		pickTarget(s);
		s.a = Math.atan2(s.ty - s.y, s.tx - s.x);
		for (let side = -1; side <= 1; side += 2)
			for (let i = 0; i < 4; i++) {
				const leg = { side, i, group: (i + (side > 0 ? 1 : 0)) % 2, fx: 0, fy: 0, sx: 0, sy: 0, ex: 0, ey: 0, t: 1 };
				const p = restFoot(s, leg, 0); leg.fx = leg.ex = p.x; leg.fy = leg.ey = p.y;
				s.legs.push(leg);
			}
		return s;
	};

	function restFoot(s, leg, lead) {
		const ang = s.a + leg.side * HIP[leg.i];
		const r = s.size * REACH[leg.i];
		return { x: s.x + Math.cos(ang) * r + Math.cos(s.a) * lead, y: s.y + Math.sin(ang) * r + Math.sin(s.a) * lead };
	}

	const area = innerWidth * innerHeight;
	const count = area < 700000 ? 2 : area < 1400000 ? 4 : 5;
	const spiders = [];
	for (let k = 0; k < count; k++) spiders.push(makeSpider(k === 0 ? 30 : rnd(16, 24), false));

	const LIFE = 4;
	const start = performance.now();
	let last = start;
	const tick = now => {
		const age = (now - start) / 1000;
		const dt = Math.min(0.05, (now - last) / 1000); last = now;
		ctx.clearRect(0, 0, W, H);
		for (let k = spiders.length - 1; k >= 0; k--) {
			const s = spiders[k];
			if (age > LIFE + k * 0.15 && !s.leaving) leave(s);
			update(s, dt);
			draw(s);
			if (s.gone) spiders.splice(k, 1);
		}
		if (spiders.length) requestAnimationFrame(tick);
		else cv.remove();
	};

	// time is up: head for the nearest screen edge and crawl off
	function leave(s) {
		s.leaving = true; s.pause = 0;
		const ex = [-120, W + 120], ey = [-120, H + 120];
		const dl = s.x, dr = W - s.x, dt_ = s.y, db = H - s.y, m = Math.min(dl, dr, dt_, db);
		if (m === dl) { s.tx = ex[0]; s.ty = s.y; } else if (m === dr) { s.tx = ex[1]; s.ty = s.y; }
		else if (m === dt_) { s.tx = s.x; s.ty = ey[0]; } else { s.tx = s.x; s.ty = ey[1]; }
	}

	function update(s, dt) {
		const dx = s.x - mouse.x, dy = s.y - mouse.y, dm = Math.hypot(dx, dy);
		const fear = s.size * 6 + 90;
		let want, speed;
		if (dm < fear || s.panic > 0) {
			// scatter: run straight away from the cursor
			want = dm < fear ? Math.atan2(dy, dx) : s.a;
			speed = s.size * 9;
			s.pause = 0; s.panic = Math.max(0, s.panic - dt);
			if (dm < fear) s.panic = Math.max(s.panic, 0.6);
		} else {
			if (s.leaving) { want = Math.atan2(s.ty - s.y, s.tx - s.x); speed = s.size * 11; }
			else if (s.pause > 0) { s.pause -= dt; speed = 0; want = s.a; }
			else {
				const tx = s.tx - s.x, ty = s.ty - s.y;
				if (Math.hypot(tx, ty) < 20) { s.pause = rnd(0.6, 3.5); pickTarget(s); }
				want = Math.atan2(ty, tx);
				speed = s.size * (Math.random() < 0.01 ? 0 : 4.2);
				if (Math.random() < 0.004) s.pause = rnd(0.3, 1.2);   // stop-and-go like a real spider
			}
		}
		let d = want - s.a; d = Math.atan2(Math.sin(d), Math.cos(d));
		s.a += d * Math.min(1, dt * (s.panic > 0 ? 9 : 4));
		s.v += (speed - s.v) * Math.min(1, dt * 8);
		s.x += Math.cos(s.a) * s.v * dt;
		s.y += Math.sin(s.a) * s.v * dt;
		// off screen: a leaving (or panicked) spider is gone for good
		if (s.x < -90 || s.x > W + 90 || s.y < -90 || s.y > H + 90) {
			if (s.leaving || s.panic > 0) s.gone = true;
			else { s.tx = W / 2; s.ty = H / 2; }
		}

		// legs: a foot steps when it drifts too far from where it wants to be
		const lead = s.v * 0.1, stepDist = s.size * 0.6, stepTime = Math.max(0.05, 0.14 - s.v / (s.size * 120));
		s.phase += dt;
		const groupBusy = [false, false];
		for (const L of s.legs) if (L.t < 1) groupBusy[L.group] = true;
		for (const L of s.legs) {
			if (L.t < 1) {
				L.t = Math.min(1, L.t + dt / stepTime);
				const e = L.t * L.t * (3 - 2 * L.t);
				L.fx = L.sx + (L.ex - L.sx) * e; L.fy = L.sy + (L.ey - L.sy) * e;
				continue;
			}
			const p = restFoot(s, L, lead);
			const far = Math.hypot(p.x - L.fx, p.y - L.fy);
			if (far > stepDist && !groupBusy[1 - L.group]) {
				L.sx = L.fx; L.sy = L.fy; L.ex = p.x; L.ey = p.y; L.t = 0;
				groupBusy[L.group] = true;
			}
		}
		// a foot never trails further than the leg can reach: drag it along instead of stretching the leg
		for (const L of s.legs) {
			const max = s.size * REACH[L.i] * 1.25;
			let dx = L.fx - s.x, dy = L.fy - s.y, d = Math.hypot(dx, dy);
			if (d > max) { L.fx = s.x + dx / d * max; L.fy = s.y + dy / d * max; }
		}
	}

	function draw(s) {
		const z = s.size;
				// legs (two bones, knee bent away from the body)
		for (const L of s.legs) {
			// hips sit around the head-chest (cephalothorax), fanned like the feet
			const cx = s.x + Math.cos(s.a) * z * 0.08, cy = s.y + Math.sin(s.a) * z * 0.08;
			const hipAng = s.a + L.side * HIP[L.i];
			const hx = cx + Math.cos(hipAng) * z * 0.2, hy = cy + Math.sin(hipAng) * z * 0.2;
			let fx = L.fx, fy = L.fy;
			const lift = L.t < 1 ? Math.sin(L.t * Math.PI) : 0;
			const bone = z * 0.62 * (REACH[L.i] - 0.1);
			let dx = fx - hx, dy = fy - hy, d = Math.hypot(dx, dy) || 1;
			if (d > bone * 1.96) { fx = hx + dx / d * bone * 1.96; fy = hy + dy / d * bone * 1.96; dx = fx - hx; dy = fy - hy; d = bone * 1.96; }
			const dd = d;
			const h = Math.sqrt(Math.max(0, bone * bone - (dd / 2) ** 2)) * (1 + lift * 0.5);
			let mx = hx + dx / 2, my = hy + dy / 2, px = -dy / d, py = dx / d;
			if ((mx - cx) * px + (my - cy) * py < 0) { px = -px; py = -py; }
			const kx = mx + px * h, ky = my + py * h;
			ctx.lineCap = "round"; ctx.lineJoin = "round";
			ctx.strokeStyle = "rgba(236,231,220,0.14)"; ctx.lineWidth = z * 0.08 + 1.4;
			ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
			ctx.strokeStyle = "#0d0b0b"; ctx.lineWidth = z * 0.08;
			ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
		}
		// body: abdomen behind, head in front
		ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
		ctx.fillStyle = "#0d0b0b"; ctx.strokeStyle = "rgba(236,231,220,0.2)"; ctx.lineWidth = 1.2;
		ctx.beginPath(); ctx.ellipse(-z * 0.5, 0, z * 0.42, z * 0.32, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
		ctx.beginPath(); ctx.ellipse(z * 0.08, 0, z * 0.22, z * 0.19, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
		// a faint red mark on the abdomen and red eyes, the game's only colour
		ctx.fillStyle = "rgba(194,57,44,0.55)";
		ctx.beginPath(); ctx.ellipse(-z * 0.55, 0, z * 0.13, z * 0.06, 0, 0, Math.PI * 2); ctx.fill();
		ctx.fillStyle = "#e0473a";
		for (const ey of [-0.09, 0.09]) { ctx.beginPath(); ctx.arc(z * 0.24, ey * z, Math.max(1.1, z * 0.045), 0, Math.PI * 2); ctx.fill(); }
		ctx.restore();
	}

	requestAnimationFrame(tick);
})();
