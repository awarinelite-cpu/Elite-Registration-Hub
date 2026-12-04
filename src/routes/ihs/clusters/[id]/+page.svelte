<script>
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { ihs } from '$lib/ihsSession.svelte.js';
	import { hub, loadHub, addSite, removeDoc, sitesOf, reportsOfSite, reportsOfCluster } from '$lib/ihsData.svelte.js';
	import { REPORT_FIELDS, showValue } from '$lib/ihs.js';
	import HubIcon from '$lib/HubIcon.svelte';

	const id = page.params.id;
	const dateField = REPORT_FIELDS.find((f) => f.key === 'date');
	let adding = $state(false);
	let name = $state('');
	let siteCode = $state('');
	let busy = $state(false);
	let error = $state('');

	onMount(() => loadHub(ihs.uid));

	const cluster = $derived(hub.clusters.find((c) => c.id === id));
	const sites = $derived(sitesOf(id));
	const total = $derived(reportsOfCluster(id).length);

	async function create(e) {
		e.preventDefault();
		if (!name.trim()) return;
		busy = true;
		error = '';
		try {
			const newId = await addSite(ihs.uid, id, name, siteCode);
			await goto(`/ihs/sites/${newId}`);
		} catch {
			error = 'Could not create the site. Check your connection and try again.';
			busy = false;
		}
	}

	async function remove() {
		if (sites.length) return alert('Remove or move this cluster’s sites first.');
		if (!confirm(`Delete ${cluster.name}? This cannot be undone.`)) return;
		try {
			await removeDoc(ihs.uid, 'ihsClusters', id);
			await goto('/ihs');
		} catch {
			alert('Could not delete. Check your connection and try again.');
		}
	}
</script>

<svelte:head><title>{cluster?.name || 'Cluster'} — IHS DMO</title></svelte:head>

<a href="/ihs" class="hub-crumb">← Dashboard</a>

{#if hub.status === 'loading' || hub.status === 'idle'}
	<div class="py-10 text-center text-slate-500">Loading…</div>
{:else if !cluster}
	<div class="hub-empty mt-3">Cluster not found.</div>
{:else}
	<h1 class="mb-0.5 mt-2 text-2xl font-extrabold">{cluster.name}</h1>
	<p class="text-sm text-slate-600">{sites.length} site{sites.length === 1 ? '' : 's'} · {total} report{total === 1 ? '' : 's'}</p>

	<div class="hub-head">
		<h2><span class="hub-dot o"><HubIcon name="site" /></span>Sites</h2>
		<button type="button" class="hub-link" onclick={() => (adding = !adding)}>{adding ? 'Cancel' : '+ New site'}</button>
	</div>

	{#if adding}
		<form class="hub-add" onsubmit={create}>
			{#if error}<div class="rounded-lg bg-red-50 p-2 text-sm text-red-700" role="alert">{error}</div>{/if}
			<label class="label" for="st-name">Site name <span class="text-red-600">*</span></label>
			<input class="input" id="st-name" bind:value={name} placeholder="e.g. Ikeja 002" maxlength="120" required />
			<label class="label" for="st-code">Site ID (optional)</label>
			<input class="input" id="st-code" bind:value={siteCode} placeholder="e.g. LA-IKJ-002" maxlength="60" />
			<button class="btn" disabled={busy || !name.trim()}>{busy ? 'Creating…' : 'Create site'}</button>
		</form>
	{/if}

	{#if !sites.length}
		<div class="hub-empty">No site in this cluster yet. Tap <b>+ New site</b> to add one.</div>
	{:else}
		<div class="hub-list">
			{#each sites as s (s.id)}
				{@const rs = reportsOfSite(s.id)}
				<a href="/ihs/sites/{s.id}" class="hub-row">
					<span class="ic o"><HubIcon name="site" /></span>
					<span class="t"><b>{s.name}</b><small>{s.siteId ? s.siteId + ' · ' : ''}{rs.length ? `last report ${showValue(dateField, rs[0].date)}` : 'no report yet'}</small></span>
					<span class="pill">{rs.length}</span>
					<span class="go" aria-hidden="true">›</span>
				</a>
			{/each}
		</div>
	{/if}

	<button type="button" class="btn-ghost mt-6 !text-red-700" onclick={remove}>Delete cluster</button>
{/if}
