<script>
	import Logo from '$lib/Logo.svelte';
	// bell/profile = admin extras; children = anything extra on the right (e.g. theme toggle)
	let { bell = false, bellDot = false, bellHref = '/admin/applications?status=pending', profileHref = '', onprofile = null, photo = '', home = '/', greeting = '', userName = '', children } = $props();
</script>

<header class="eh print:hidden">
	<svg class="eh-wave" viewBox="0 0 400 130" preserveAspectRatio="none" aria-hidden="true">
		<path d="M0 62 C70 78 150 112 240 128 L0 130 Z" fill="#f58a1f" opacity=".95" />
		<path d="M0 92 C90 96 170 118 250 130 L0 130 Z" fill="#fde2c2" opacity=".9" />
		<path d="M400 40 C360 70 330 96 290 130 L400 130 Z" fill="#0c7a34" />
	</svg>
	<div class="eh-row">
		<a href={home} class="eh-brand" aria-label="Elite Registration Hub">
			<Logo size={76} />
			<span class="eh-text">
				{#if userName}
					<span class="eh-name eh-hi">{greeting || 'Welcome'}</span>
					<span class="eh-sub eh-user">{userName}</span>
				{:else}
					<span class="eh-name">Elite</span>
					<span class="eh-sub">Registration Hub</span>
					<span class="eh-tag">Your goals are valid. Keep going.</span>
					<svg class="eh-under" viewBox="0 0 200 10" preserveAspectRatio="none" aria-hidden="true"><path d="M2 6 C50 1 110 1 198 7" fill="none" stroke="#f26a0f" stroke-width="2.4" stroke-linecap="round" /></svg>
				{/if}
			</span>
		</a>
		<div class="eh-right">
			{#if bell}
				<a href={bellHref} class="eh-btn eh-bell" aria-label="Pending applications">
					<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z" /><path d="M10 20a2 2 0 0 0 4 0" /></svg>
					{#if bellDot}<span class="eh-dot"></span>{/if}
				</a>
			{/if}
			{#snippet face()}
				{#if photo}<img src={photo} alt="" class="eh-photo" />{:else}<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="8.5" r="3.6" /><path d="M5 20c.6-3.8 3.6-6 7-6s6.4 2.2 7 6" /></svg>{/if}
			{/snippet}
			{#if onprofile}
				<button type="button" class="eh-btn eh-ring" aria-label="Open menu" onclick={onprofile}>{@render face()}</button>
			{:else if profileHref}
				<a href={profileHref} class="eh-btn eh-ring" aria-label="Profile">{@render face()}</a>
			{/if}
			{@render children?.()}
		</div>
	</div>
</header>

<style>
	.eh { position: relative; overflow: hidden; color: #0d3b1e; padding: .8rem 1.1rem 1.1rem; background: #fff; border-radius: 0 0 2.2rem 0; }
	.eh-wave { position: absolute; left: 0; right: 0; bottom: 0; width: 100%; height: 55%; display: block; pointer-events: none; }
	.eh-row { position: relative; max-width: 64rem; margin: 0 auto; display: flex; align-items: flex-start; justify-content: space-between; gap: .75rem; padding-top: env(safe-area-inset-top, 0px); }
	.eh-brand { display: flex; align-items: flex-start; gap: .7rem; text-decoration: none; color: inherit; min-width: 0; }
	.eh-text { position: relative; display: flex; flex-direction: column; line-height: 1.05; min-width: 0; padding-top: .15rem; }
	.eh-name { font-size: 2.6rem; font-weight: 800; letter-spacing: -.01em; color: #0d2a18; }
	.eh-sub { font-size: 1.55rem; font-weight: 700; color: #f26a0f; margin-top: -.15rem; letter-spacing: -.005em; }
	.eh-tag { margin-top: .3rem; font-size: .98rem; font-style: italic; font-weight: 500; color: #0d2a18; }
	.eh-under { width: 62%; height: .5rem; margin: .1rem 0 0 auto; display: block; }
	.eh-hi { font-size: 2.1rem; line-height: 1.05; }
	.eh-user { font-size: 1.15rem; margin-top: .15rem; overflow-wrap: anywhere; }
	.eh-right { display: flex; align-items: center; gap: .9rem; flex: none; padding-top: .55rem; }
	.eh-btn { background: transparent; border: 0; cursor: pointer; position: relative; display: grid; place-items: center; width: 3rem; height: 3rem; border-radius: 50%; color: #0b6b2f; text-decoration: none; }
	.eh-ring { width: 3.5rem; height: 3.5rem; padding: 3px; border: 2.5px solid #f58a1f; background: #fff; overflow: hidden; box-shadow: 0 4px 10px -4px rgba(242, 106, 15, .6); }
	.eh-photo { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; display: block; }
	.eh-dot { position: absolute; top: .15rem; right: .1rem; width: .85rem; height: .85rem; border-radius: 50%; background: #ef4444; border: 2px solid #fff; }
	:global(html.dark) .eh { background: #0f2a1a; color: #f1f5ef; }
	:global(html.dark) .eh-name, :global(html.dark) .eh-tag { color: #f1f5ef; }
	:global(html.dark) .eh-btn { color: #7fe0a0; }
	@media (max-width: 380px) { .eh-name { font-size: 2.1rem; } .eh-sub { font-size: 1.25rem; } .eh-tag { font-size: .85rem; } }
</style>
