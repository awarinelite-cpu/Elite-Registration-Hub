<script>
	// Elite Registration Hub badge: orange ring, white disc, green "E" built from form-field bars,
	// orange sparkle and an orange verified-check seal.
	let { size = 64 } = $props();
	const uid = $props.id();
</script>

<svg viewBox="0 0 100 100" width={size} height={size} fill="none" aria-hidden="true">
	<defs>
		<linearGradient id="{uid}-or" x1="0" y1="0" x2="1" y2="1">
			<stop offset="0" stop-color="#ffa43a" />
			<stop offset="1" stop-color="#e85d04" />
		</linearGradient>
		<linearGradient id="{uid}-gr" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#14893f" />
			<stop offset="1" stop-color="#06501f" />
		</linearGradient>
		<radialGradient id="{uid}-bg" cx=".4" cy=".3" r=".9">
			<stop offset="0" stop-color="#ffffff" />
			<stop offset="1" stop-color="#fff1e3" />
		</radialGradient>
	</defs>
	<circle cx="50" cy="50" r="48.5" fill="url(#{uid}-or)" />
	<circle cx="50" cy="50" r="43" fill="url(#{uid}-bg)" />
	<g fill="url(#{uid}-gr)">
		<rect x="25" y="26" width="11" height="44" rx="2.6" />
		<rect x="25" y="26" width="36" height="11" rx="2.6" />
		<rect x="25" y="43" width="29" height="11" rx="2.6" />
		<rect x="25" y="59" width="36" height="11" rx="2.6" />
	</g>
	<path d="M72 18 Q73.3 25 80 26 Q73.3 27 72 34 Q70.7 27 64 26 Q70.7 25 72 18 Z" fill="url(#{uid}-or)" />
	<circle cx="71" cy="70" r="13" fill="url(#{uid}-or)" stroke="#fff" stroke-width="3" />
	<path d="M64.6 70.6 L69.2 75.2 L77.6 65.2" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" />
</svg>
