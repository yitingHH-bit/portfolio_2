// Reward lab (ml.html): a grid world in the spirit of the Go2 navigation task. The route shown is the one that
// earns the most reward under the current settings, found by search (Dijkstra). It illustrates reward shaping;
// it is not a trained policy. Reward = goal reward - step cost x distance - collision penalty x crashes
// - near-miss penalty x closeness to obstacles. If no route pays, the best policy is to stay still.
(() => {
	const lab = document.querySelector(".rl-lab");
	if (!lab) return;
	const cv = lab.querySelector("canvas"), ctx = cv.getContext("2d");
	const msg = lab.querySelector(".rl-msg"), stats = lab.querySelector(".rl-stats");
	const W = 36, H = 14, S = [1, 7], G = [34, 7];
	const block = new Uint8Array(W * H);
	const rect = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) block[y * W + x] = 1; };
	rect(8, 0, 9, 9); rect(16, 4, 17, 13); rect(24, 5, 26, 8); rect(30, 0, 30, 4); rect(30, 11, 30, 13); rect(12, 12, 13, 13); rect(21, 0, 21, 1);
	// distance to the nearest obstacle (for the near-miss term)
	const near = new Float32Array(W * H);
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
		let d = 9;
		for (let v = Math.max(0, y - 3); v <= Math.min(H - 1, y + 3); v++) for (let u = Math.max(0, x - 3); u <= Math.min(W - 1, x + 3); u++)
			if (block[v * W + u]) d = Math.min(d, Math.hypot(u - x, v - y));
		near[y * W + x] = block[y * W + x] ? 0 : Math.max(0, 1 - (d - 1) / 2.2);
	}

	const P = { goal: 100, step: 0.5, crash: 20, nearw: 0 };   // near-miss term kept at 0 (no slider)
	const PRESETS = {
		nocrash: { goal: 100, step: 0.5, crash: 0, nearw: 0, label: "No collision penalty" },
		balanced: { goal: 100, step: 0.5, crash: 20, nearw: 0, label: "Balanced" },
		notworth: { goal: 10, step: 0.5, crash: 20, nearw: 0, label: "Goal not worth it" },
	};

	const solve = () => {
		const N = W * H, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N);
		const s = S[1] * W + S[0], g = G[1] * W + G[0];
		dist[s] = 0;
		for (;;) {   // small grid: plain O(N^2) Dijkstra is fine
			let u = -1, best = Infinity;
			for (let i = 0; i < N; i++) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
			if (u < 0 || u === g) break;
			done[u] = 1;
			const ux = u % W, uy = (u / W) | 0;
			for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
				if (!dx && !dy) continue;
				const x = ux + dx, y = uy + dy; if (x < 0 || y < 0 || x >= W || y >= H) continue;
				const v = y * W + x, len = dx && dy ? Math.SQRT2 : 1;
				const c = P.step * len + (block[v] ? P.crash : 0) + P.nearw * near[v] * len;
				if (dist[u] + c < dist[v]) { dist[v] = dist[u] + c; prev[v] = u; }
			}
		}
		const path = []; for (let v = g; v >= 0; v = prev[v]) path.unshift([v % W, (v / W) | 0]);
		let len = 0, crashes = 0, nearSum = 0;
		for (let i = 1; i < path.length; i++) {
			const [x, y] = path[i], [px, py] = path[i - 1];
			len += Math.hypot(x - px, y - py);
			if (block[y * W + x]) crashes++;
			nearSum += near[y * W + x];
		}
		return { path, cost: dist[g], len, crashes, nearSum };
	};

	let res, stays, t0 = 0, cell = 20, dpr = 1;
	const size = () => {
		dpr = Math.min(2, devicePixelRatio || 1);
		const w = cv.clientWidth; cell = w / W;
		cv.width = Math.round(w * dpr); cv.height = Math.round(cell * H * dpr);
		cv.style.height = cell * H + "px";
	};
	const fmt = v => (Math.round(v * 10) / 10).toString();

	const update = () => {
		res = solve();
		const total = P.goal - res.cost;
		stays = total < 0;
		lab.querySelectorAll("input[type=range]").forEach(r => { r.value = P[r.name]; r.nextElementSibling.textContent = fmt(P[r.name]); });
		stats.innerHTML = stays
			? `<span>Steps <b>0</b></span><span>Collisions <b>0</b></span><span>Total reward <b>0</b></span>`
			: `<span>Path <b>${fmt(res.len)}</b> cells</span><span>Collisions <b class="${res.crashes ? "bad" : ""}">${res.crashes}</b></span><span>Total reward <b>${fmt(total)}</b></span>`;
		msg.className = "rl-msg" + (stays || res.crashes ? " bad" : "");
		msg.textContent = stays
			? `Reaching the goal costs ${fmt(res.cost)} but only pays ${fmt(P.goal)}. The best policy is to stay still.`
			: res.crashes
				? `Nothing in the reward says crashing is bad, so the shortest route goes straight through ${res.crashes} obstacle cells.`
				: P.nearw >= 3
					? "The near-miss penalty outweighs the time cost: it takes the long, wide, safe way round."
					: "It goes round the obstacles and reaches the goal without a single collision: the behaviour we wanted.";
		t0 = performance.now();
	};

	const draw = now => {
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, cv.width, cv.height);
		for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
			const i = y * W + x;
			ctx.fillStyle = block[i] ? "#5a5047" : (x + y) % 2 ? "#161311" : "#191513";
			ctx.fillRect(x * cell, y * cell, cell + .5, cell + .5);
			if (!block[i] && P.nearw > 0 && near[i] > 0) { ctx.fillStyle = `rgba(224,86,63,${Math.min(.42, near[i] * P.nearw * .07)})`; ctx.fillRect(x * cell, y * cell, cell + .5, cell + .5); }
		}
		const c = (p, k = .5) => [(p[0] + k) * cell, (p[1] + k) * cell];
		// goal and start
		const [gx, gy] = c(G), pulse = 1 + .12 * Math.sin(now / 300);
		ctx.strokeStyle = "#3fb7b0"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(gx, gy, cell * .55 * pulse, 0, 7); ctx.stroke();
		ctx.fillStyle = "#3fb7b0"; ctx.beginPath(); ctx.arc(gx, gy, cell * .22, 0, 7); ctx.fill();
		const [sx, sy] = c(S); ctx.strokeStyle = "#8d857a"; ctx.lineWidth = 2; ctx.strokeRect(sx - cell * .4, sy - cell * .4, cell * .8, cell * .8);
		// route and agent
		const path = res.path, speed = 12;   // cells per second
		let along = stays ? 0 : Math.max(0, Math.min(path.length - 1, (now - t0) / 1000 * speed));
		if (!stays && along >= path.length - 1 && now - t0 > (path.length / speed + 1.6) * 1000) { t0 = now; along = 0; }
		if (!stays) {
			ctx.strokeStyle = "rgba(233,180,76,.28)"; ctx.lineWidth = 2; ctx.setLineDash([4, 5]);
			ctx.beginPath(); path.forEach((p, i) => { const [x, y] = c(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); ctx.setLineDash([]);
			ctx.strokeStyle = "#e9b44c"; ctx.lineWidth = 3.5; ctx.beginPath();
			const k = Math.floor(along);
			for (let i = 0; i <= k; i++) { const [x, y] = c(path[i]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
			const a = path[k], b = path[Math.min(k + 1, path.length - 1)], f = along - k;
			const ax = (a[0] + (b[0] - a[0]) * f + .5) * cell, ay = (a[1] + (b[1] - a[1]) * f + .5) * cell;
			ctx.lineTo(ax, ay); ctx.stroke();
			for (let i = 1; i <= k; i++) if (block[path[i][1] * W + path[i][0]]) {
				const [x, y] = c(path[i]); ctx.strokeStyle = "#ff6a50"; ctx.lineWidth = 2.5;
				ctx.beginPath(); ctx.moveTo(x - cell * .3, y - cell * .3); ctx.lineTo(x + cell * .3, y + cell * .3); ctx.moveTo(x + cell * .3, y - cell * .3); ctx.lineTo(x - cell * .3, y + cell * .3); ctx.stroke();
			}
			agent(ax, ay, Math.atan2(b[1] - a[1], b[0] - a[0] || .0001));
		} else {
			agent(sx, sy + Math.sin(now / 500) * 1.5, 0);
		}
		requestAnimationFrame(draw);
	};
	const agent = (x, y, ang) => {
		ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
		ctx.fillStyle = "#e8e2d8"; ctx.beginPath(); ctx.roundRect(-cell * .42, -cell * .26, cell * .84, cell * .52, cell * .14); ctx.fill();
		ctx.fillStyle = "#e9b44c"; ctx.beginPath(); ctx.arc(cell * .28, 0, cell * .1, 0, 7); ctx.fill();
		ctx.restore();
	};

	// controls
	let touched = false, auto = null;
	lab.querySelectorAll("input[type=range]").forEach(r => r.addEventListener("input", () => { touched = true; stopAuto(); P[r.name] = +r.value; markPreset(null); update(); }));
	const markPreset = k => lab.querySelectorAll("[data-preset]").forEach(b => b.classList.toggle("on", b.dataset.preset === k));
	const usePreset = k => { Object.assign(P, PRESETS[k]); delete P.label; markPreset(k); update(); };
	lab.querySelectorAll("[data-preset]").forEach(b => b.addEventListener("click", () => { touched = true; stopAuto(); usePreset(b.dataset.preset); }));
	const order = ["nocrash", "balanced", "notworth"];
	const stopAuto = () => { clearInterval(auto); auto = null; };
	new IntersectionObserver(es => {
		if (es[0].isIntersecting && !touched && !auto && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
			let i = 0; usePreset(order[0]);
			auto = setInterval(() => { if (touched) return stopAuto(); i = (i + 1) % order.length; usePreset(order[i]); }, 4000);
		} else if (!es[0].isIntersecting) stopAuto();
	}, { threshold: 0.4 }).observe(lab);

	size(); usePreset("balanced");
	new ResizeObserver(size).observe(cv);
	requestAnimationFrame(draw);
})();
